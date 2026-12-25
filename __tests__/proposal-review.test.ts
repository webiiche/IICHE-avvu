import { describe, expect, it } from 'vitest';
import { buildEventApprovalSteps } from '../components/events/EventApprovalTrail';
import { canSeeReviewNote } from '@/lib/event-review-notes';
import { canSignAsExecutive, isReturnedForChanges, reviewTargetsFor } from '@/lib/proposal-workflow-rules';

const president = { isFaculty: false, isAdmin: true, isOfficeBearer: true };

describe('proposals sent back for changes', () => {
  it('keeps office bearers out of the executive step, even with admin access', () => {
    expect(canSignAsExecutive({ ...president, wingPosition: null })).toBe(false);
    expect(canSignAsExecutive({ isFaculty: false, isAdmin: false, isOfficeBearer: false, wingPosition: 'head' })).toBe(true);
    expect(canSignAsExecutive({ isFaculty: false, isAdmin: false, isOfficeBearer: false, wingPosition: 'co_head' })).toBe(false);
  });
  it('tells a returned proposal from a first executive review', () => {
    expect(isReturnedForChanges({ status: 'pending_head_approval', review_sent_by: 'ob' })).toBe(true);
    expect(isReturnedForChanges({ status: 'pending_head_approval', review_sent_by: null })).toBe(false);
    expect(isReturnedForChanges({ status: 'pending_ec_approval', review_sent_by: 'ob' })).toBe(false);
  });
  it('defaults to the executive and never offers the current step', () => {
    expect(reviewTargetsFor(president, 'pending_ec_approval')).toEqual(['head', 'cohead']);
    expect(reviewTargetsFor(president, 'pending_head_approval')).toEqual(['cohead', 'ec']);
  });
  it('shows notes to the proposing wing and office bearers only', () => {
    const event = { committee_id: 'c1', proposed_by: 'p' };
    expect(canSeeReviewNote(event, { id: 'x', isOfficeBearer: true, committeeIds: [] })).toBe(true);
    expect(canSeeReviewNote(event, { id: 'x', isOfficeBearer: false, committeeIds: ['c1'] })).toBe(true);
    expect(canSeeReviewNote(event, { id: 'x', isOfficeBearer: false, committeeIds: ['c2'] })).toBe(false);
  });
});

describe('approval trail', () => {
  const base = { status: 'pending_faculty_approval', committee_id: 'c1', head_approved_by: 'ob', head_approver: { name: 'OB' }, ec_approvals: [{ user_id: 'ob', approved: true, profiles: { name: 'OB' } }] };
  it('does not repeat an office bearer as executive when an executive proposed the event', () => {
    const steps = buildEventApprovalSteps({ ...base, proposer: { committee_members: [{ committee_id: 'c1', position: 'head' }] } });
    expect(steps.map((s) => s.role)).toEqual(['Office bearers', 'Faculty']);
  });
  it('keeps a needed executive approval as it was recorded', () => {
    const steps = buildEventApprovalSteps({ ...base, proposer: { committee_members: [{ committee_id: 'c1', position: 'member' }] } });
    expect(steps.map((s) => s.role)).toEqual(['Executive', 'Office bearers', 'Faculty']);
  });
});
