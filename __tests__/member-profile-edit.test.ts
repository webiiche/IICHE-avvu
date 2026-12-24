import { describe, expect, it } from 'vitest';
import {
  canSendEventParticipantEmail,
  isPrCommitteeMember,
} from '@/lib/member-profile-edit';

describe('event participant email access', () => {
  it('allows PR committee, faculty, and admins only', () => {
    expect(isPrCommitteeMember([{ committees: { name: 'PR Committee' } }])).toBe(true);
    expect(isPrCommitteeMember([{ committees: { name: 'Program Committee' } }])).toBe(false);
    expect(isPrCommitteeMember([{ committees: { name: 'Publicity Committee' } }])).toBe(false);
    expect(canSendEventParticipantEmail({ is_faculty: true, role: 'student' }, [])).toBe(true);
    expect(canSendEventParticipantEmail({ is_admin: true, role: 'student' }, [])).toBe(true);
    expect(canSendEventParticipantEmail({ role: 'super_admin' }, [])).toBe(true);
    expect(
      canSendEventParticipantEmail({ role: 'student' }, [{ committees: { name: 'PR Committee' } }]),
    ).toBe(true);
    expect(
      canSendEventParticipantEmail({ role: 'student' }, [{ committees: { name: 'Technical Committee' } }]),
    ).toBe(false);
  });
});
