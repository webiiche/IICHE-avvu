import { describe, expect, it } from 'vitest';
import { listLeaderApprovals, type LeaderApprovalRows } from '@/lib/leader-approvals';

const now = new Date('2026-12-26T00:00:00Z').getTime();
const rows = (change: Partial<LeaderApprovalRows>): LeaderApprovalRows => ({
  proposals: [], approvedEventIds: [], posters: [], tasks: [], newMembers: 0, signsProposals: true, ...change,
});

describe('approvals of the president and vice president', () => {
  it('opens the event for each kind', () => {
    const list = listLeaderApprovals(rows({
      proposals: [{ id: 'a', title: 'Talk', status: 'pending_ec_approval' }, { id: 'b', title: 'Trip', status: 'rejected_by_head' }],
      posters: [{ id: 'c', title: 'Quiz' }],
      tasks: [{ id: 't', title: 'Book hall', event_id: 'd' }, { id: 'u', title: 'Note', event_id: null }],
      newMembers: 2,
    }), now);
    expect(list.map((item) => item.href)).toEqual([
      '/dashboard/proposals?status=pending_ec_approval&event=a',
      '/dashboard/proposals?status=all&event=b',
      '/dashboard/event-detail/c#poster',
      '/dashboard/event-detail/d#task-approvals',
      '/dashboard/tasks',
      '/dashboard/admin/approvals',
    ]);
  });

  it('puts the soonest event first and past or undated ones after', () => {
    const list = listLeaderApprovals(rows({
      proposals: [
        { id: 'none', title: '', status: 'pending_ec_approval' },
        { id: 'past', title: '', status: 'pending_ec_approval', event_date: '2026-01-01T00:00:00Z' },
        { id: 'later', title: '', status: 'pending_ec_approval', event_date: '2027-03-01T00:00:00Z' },
      ],
      posters: [{ id: 'soon', title: '', event_date: '2027-01-02T00:00:00Z' }],
    }), now);
    expect(list.slice(0, 2).map((item) => item.key)).toEqual(['poster:soon', 'proposal:later']);
  });

  it('leaves out what they approved already or do not sign', () => {
    const proposals = [{ id: 'a', title: 'Talk', status: 'pending_ec_approval' }];
    expect(listLeaderApprovals(rows({ proposals, approvedEventIds: ['a'] }), now)).toEqual([]);
    expect(listLeaderApprovals(rows({ proposals, signsProposals: false }), now)).toEqual([]);
  });
});
