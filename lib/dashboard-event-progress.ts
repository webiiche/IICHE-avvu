import type { SupabaseClient } from '@supabase/supabase-js';
import { summarizeEventParticipantCounts } from '@/lib/event-participant-groups';

/** Heavy event-progress payload — fetched after first paint, not in the RSC critical path. */
export async function loadDashboardEventProgress(supabase: SupabaseClient) {
  const { data: eventProposals } = await supabase
    .from('events')
    .select(
      '*, committees(name), proposer:profiles!events_proposed_by_fkey(name, is_faculty, is_admin, executive_role, committee_members(committee_id, position))',
    )
    .in('status', ['active', 'in_progress', 'faculty_approved'])
    .order('created_at', { ascending: false })
    .limit(10);

  if (!eventProposals?.length) return [];

  const eventIds = eventProposals.map((e: { id: string }) => e.id);
  const approverIds = [
    ...new Set(
      eventProposals
        .flatMap((e: any) => [e.associate_approved_by, e.head_approved_by, e.faculty_approved_by])
        .filter(Boolean),
    ),
  ];

  const [tasksRes, approversRes, ecApprovalsRes, participantsRes, participantGroupsRes] =
    await Promise.all([
      supabase
        .from('task_assignments')
        .select(
          'id, title, status, progress, completed_at, assigned_to_committee, assigned_committee:assigned_to_committee(name), event_id',
        )
        .in('event_id', eventIds)
        .not('status', 'in', '(pending_ec_approval,rejected)'),
      approverIds.length > 0
        ? supabase.from('profiles').select('id, name').in('id', approverIds)
        : Promise.resolve({ data: [] as any[] }),
      supabase
        .from('ec_approvals')
        .select('event_id, user_id, approved, approved_at, profiles(name)')
        .in('event_id', eventIds)
        .eq('approved', true),
      supabase
        .from('event_participants')
        .select('event_id, participant_group')
        .in('event_id', eventIds)
        .limit(10000),
      supabase
        .from('event_participant_groups')
        .select('event_id, name, sort_order')
        .in('event_id', eventIds),
    ]);

  const participantCounts = summarizeEventParticipantCounts(
    participantsRes.data || [],
    participantGroupsRes.data || [],
  );
  const approverById = Object.fromEntries((approversRes.data || []).map((p: any) => [p.id, p]));
  const ecByEvent = (ecApprovalsRes.data || []).reduce((acc: Record<string, any[]>, row: any) => {
    if (!acc[row.event_id]) acc[row.event_id] = [];
    acc[row.event_id].push(row);
    return acc;
  }, {});

  const tasksByEvent = (tasksRes.data || []).reduce((acc: Record<string, any[]>, task: any) => {
    if (!acc[task.event_id]) acc[task.event_id] = [];
    acc[task.event_id].push(task);
    return acc;
  }, {});

  return eventProposals.map((event: any) => ({
    ...event,
    associate_approver: approverById[event.associate_approved_by] || null,
    head_approver: approverById[event.head_approved_by] || null,
    faculty_approver: approverById[event.faculty_approved_by] || null,
    ec_approvals: ecByEvent[event.id] || [],
    tasks: tasksByEvent[event.id] || [],
    participants: participantCounts[event.id] || { total: 0, slots: [] },
  }));
}
