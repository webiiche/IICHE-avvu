import type { SupabaseClient } from '@supabase/supabase-js';
import { summarizeEventParticipantCounts } from '@/lib/event-participant-groups';

/** Heavy event-progress payload — fetched after first paint, not in the RSC critical path. */
export async function loadDashboardEventProgress(supabase: SupabaseClient) {
  const { data: eventProposals } = await supabase
    .from('event_proposals')
    .select(`
      id,
      title,
      status,
      faculty_approved,
      faculty_rejected,
      president_approved,
      president_rejected,
      vice_president_approved,
      vice_president_rejected,
      secretary_approved,
      secretary_rejected,
      treasurer_approved,
      treasurer_rejected,
      event_date,
      committees:proposing_committee_id (name)
    `)
    .in('status', ['approved', 'in_progress', 'pending'])
    .order('event_date', { ascending: true })
    .limit(10);

  if (!eventProposals?.length) return [];

  const eventIds = eventProposals.map((e: { id: string }) => e.id);

  const [{ data: allTasks }, { data: ecApprovals }, { data: participantRows }] = await Promise.all([
    supabase
      .from('tasks')
      .select(
        `
        id,
        title,
        status,
        progress,
        event_id,
        completed_at,
        assigned_committee:committees!tasks_assigned_committee_id_fkey(name)
      `,
      )
      .in('event_id', eventIds),
    supabase.from('ec_approvals').select('event_id, role, decision').in('event_id', eventIds),
    supabase.from('event_participants').select('event_id, group_name').in('event_id', eventIds).limit(10000),
  ]);

  const tasksByEvent = new Map<string, any[]>();
  (allTasks || []).forEach((task: any) => {
    if (!task.event_id) return;
    const list = tasksByEvent.get(task.event_id) || [];
    list.push(task);
    tasksByEvent.set(task.event_id, list);
  });

  const ecByEvent = new Map<string, Array<{ role: string; decision: string }>>();
  (ecApprovals || []).forEach((row: any) => {
    if (!row?.event_id) return;
    const list = ecByEvent.get(row.event_id) || [];
    list.push({ role: String(row.role || ''), decision: String(row.decision || '') });
    ecByEvent.set(row.event_id, list);
  });

  const participantsByEvent = summarizeEventParticipantCounts(participantRows || []);

  return eventProposals.map((event: any) => ({
    ...event,
    tasks: tasksByEvent.get(event.id) || [],
    ec_approvals: ecByEvent.get(event.id) || [],
    participants: participantsByEvent.get(event.id),
  }));
}
