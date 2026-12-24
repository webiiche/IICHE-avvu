import { describe, expect, it } from 'vitest';
import { isPortalLeader } from '@/lib/permissions';

describe('hiring and election menu access', () => {
  it('includes office bearers, HOD, faculty and admins', () => {
    expect(isPortalLeader({ role: 'student', executive_role: 'treasurer' })).toBe(true);
    expect(isPortalLeader({ role: 'hod' })).toBe(true);
    expect(isPortalLeader({ role: 'faculty_advisor' })).toBe(true);
    expect(isPortalLeader({ role: 'student', is_faculty: true })).toBe(true);
    expect(isPortalLeader({ role: 'student', is_admin: true })).toBe(true);
    expect(isPortalLeader({ role: 'super_admin' })).toBe(true);
  });

  it('leaves out wing members and missing profiles', () => {
    for (const role of ['student', 'committee_member', 'committee_head', 'committee_cohead']) {
      expect(isPortalLeader({ role, executive_role: null, is_admin: false, is_faculty: false })).toBe(false);
    }
    expect(isPortalLeader(null)).toBe(false);
  });
});
