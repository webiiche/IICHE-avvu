import type { SupabaseClient } from '@supabase/supabase-js';
import { summarizeEventParticipantCounts } from '@/lib/event-participant-groups';

/** Everything about the running events in one request. The home page asks for it after it is on the screen. */
export async function loadDashboardEventProgress(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('events')
    .select(
      `*, committees(name),
      proposer:profiles!events_proposed_by_fkey(name, is_faculty, is_admin, executive_role, committee_members(committee_id, position)),
      associate_approver:profiles!events_associate_approved_by_fkey(id, name),
      head_approver:profiles!events_head_approved_by_fkey(id, name),
      faculty_approver:profiles!events_faculty_approved_by_fkey(id, name),
      ec_approvals(event_id, user_id, approved, approved_at, profiles(name)),
      tasks:task_assignments(id, title, status, progress, completed_at, assigned_to_committee, event_id, assigned_committee:assigned_to_committee(name)),
      event_participants(event_id, participant_group),
      event_participant_groups(event_id, name, sort_order)`,
    )
    .in('status', ['active', 'in_progress', 'faculty_approved'])
    .eq('ec_approvals.approved', true)
    .not('tasks.status', 'in', '(pending_ec_approval,rejected)')
    .order('created_at', { ascending: false })
    .limit(10);
  // The page then offers to try again, instead of looking as if there were no events.
  if (error) throw error;

  const events = (data || []) as any[];
  const counts = summarizeEventParticipantCounts(
    events.flatMap((event) => event.event_participants || []),
    events.flatMap((event) => event.event_participant_groups || []),
  );
  return events.map(({ event_participants, event_participant_groups, ...event }) => ({
    ...event,
    participants: counts[event.id] || { total: 0, slots: [] },
  }));
}
