import {
  executiveRoleCountsForProposalEc,
  normalizeProposalThresholds,
} from '@/lib/proposal-workflow-rules';
import { isPortalAdmin } from '@/lib/permissions';

/** Everything that waits for the president or the vice president. */
export type LeaderApproval = {
  key: string;
  kind: 'proposal' | 'rejection' | 'poster' | 'task' | 'members';
  title: string;
  detail: string;
  /** Opens the event, at the place where it is approved. */
  href: string;
  eventDate: string | null;
};

export const LEADER_APPROVAL_LABELS: Record<LeaderApproval['kind'], string> = {
  proposal: 'Event proposal',
  rejection: 'Rejected by an executive',
  poster: 'Poster',
  task: 'Task',
  members: 'New members',
};

type Named = { name?: string | null } | { name?: string | null }[] | null | undefined;
type EventRow = { id: string; title: string | null; status?: string | null; event_date?: string | null; committees?: Named };
type TaskRow = {
  id: string;
  title: string | null;
  event_id: string | null;
  send_to_all?: boolean | null;
  event?: { title?: string | null; event_date?: string | null } | { title?: string | null; event_date?: string | null }[] | null;
  assigned_to?: Named;
};

export type LeaderApprovalRows = {
  proposals: EventRow[];
  /** Events this member has already approved, while a second approval is still missing. */
  approvedEventIds: string[];
  posters: EventRow[];
  tasks: TaskRow[];
  newMembers: number;
  /** False when the settings give the office bearer step to the secretaries. */
  signsProposals: boolean;
};

const first = <T,>(value: T | T[] | null | undefined): T | null => (Array.isArray(value) ? value[0] ?? null : value ?? null);

/** The soonest event comes first. Events without a date, and past ones, come after it. */
export function listLeaderApprovals(rows: LeaderApprovalRows, now = Date.now()): LeaderApproval[] {
  const approved = new Set(rows.approvedEventIds);
  const list: LeaderApproval[] = [];
  for (const row of rows.proposals) {
    const rejected = row.status === 'rejected_by_head';
    if (!rejected && (!rows.signsProposals || approved.has(row.id))) continue;
    list.push({
      key: `${rejected ? 'rejection' : 'proposal'}:${row.id}`,
      kind: rejected ? 'rejection' : 'proposal',
      title: row.title || 'Event',
      detail: first(row.committees)?.name || 'Wing',
      href: `/dashboard/proposals?status=${rejected ? 'all' : 'pending_ec_approval'}&event=${row.id}`,
      eventDate: row.event_date ?? null,
    });
  }
  for (const row of rows.posters) {
    list.push({
      key: `poster:${row.id}`,
      kind: 'poster',
      title: row.title || 'Event',
      detail: first(row.committees)?.name || 'Wing',
      href: `/dashboard/event-detail/${row.id}#poster`,
      eventDate: row.event_date ?? null,
    });
  }
  for (const row of rows.tasks) {
    const event = first(row.event);
    const to = row.send_to_all ? 'Everyone' : first(row.assigned_to)?.name;
    list.push({
      key: `task:${row.id}`,
      kind: 'task',
      title: row.title || 'Task',
      detail: [event?.title, to && `for ${to}`].filter(Boolean).join(' · '),
      href: row.event_id ? `/dashboard/event-detail/${row.event_id}#task-approvals` : '/dashboard/tasks',
      eventDate: event?.event_date ?? null,
    });
  }
  const order = (item: LeaderApproval) => {
    const time = item.eventDate ? new Date(item.eventDate).getTime() : NaN;
    return time >= now ? time : Number.MAX_SAFE_INTEGER;
  };
  list.sort((a, b) => order(a) - order(b));
  if (rows.newMembers > 0) {
    list.push({
      key: `members:${rows.newMembers}`,
      kind: 'members',
      title: rows.newMembers === 1 ? '1 person wants to join the portal' : `${rows.newMembers} people want to join the portal`,
      detail: 'Give them a wing',
      href: '/dashboard/admin/approvals',
      eventDate: null,
    });
  }
  return list;
}

/** Throws when a list could not be read, so that a failure is never shown as "nothing is waiting". */
export async function loadLeaderApprovals(
  supabase: any,
  profile: { id?: string; executive_role?: string | null; is_admin?: boolean | null; role?: string | null },
): Promise<LeaderApproval[]> {
  const [config, events, tasks, members] = await Promise.all([
    supabase.from('workflow_config').select('config').eq('workflow_type', 'approval_thresholds').maybeSingle(),
    supabase
      .from('events')
      .select('id, title, status, event_date, poster_status, poster_url, committees(name), ec_approvals(user_id)')
      .or('status.in.(pending_ec_approval,rejected_by_head),and(poster_status.eq.pending_president_approval,poster_url.not.is.null)')
      .eq('ec_approvals.user_id', profile.id)
      .eq('ec_approvals.approved', true),
    supabase.from('task_assignments').select('id, title, event_id, send_to_all, event:event_id(title, event_date), assigned_to:assigned_to_committee(name)').eq('status', 'pending_ec_approval'),
    isPortalAdmin(profile)
      ? supabase.from('profiles').select('id').eq('approved', false)
      : { data: [], error: null },
  ]);
  const failed = [config, events, tasks, members].find((result) => result.error);
  if (failed) throw failed.error;
  const rules = normalizeProposalThresholds(config.data?.config);
  const rows = (events.data || []) as (EventRow & { poster_status?: string | null; poster_url?: string | null; ec_approvals?: unknown[] })[];
  return listLeaderApprovals({
    proposals: rows.filter((row) => row.status === 'pending_ec_approval' || row.status === 'rejected_by_head'),
    approvedEventIds: rows.filter((row) => row.ec_approvals?.length).map((row) => row.id),
    posters: rows.filter((row) => row.poster_status === 'pending_president_approval' && row.poster_url),
    tasks: tasks.data || [],
    newMembers: (members.data || []).length,
    signsProposals: executiveRoleCountsForProposalEc(profile.executive_role, rules.proposal_ec_approval),
  });
}
