import { describe, expect, it } from 'vitest';
import { isPortalAdmin } from '@/lib/permissions';

describe('Admin Panel and Member profiles access', () => {
  it('allows admins only', () => {
    expect(isPortalAdmin({ role: 'student', is_admin: true })).toBe(true);
    expect(isPortalAdmin({ role: 'super_admin' })).toBe(true);
    for (const role of ['faculty_advisor', 'hod', 'committee_head', 'program_head', 'student']) {
      expect(isPortalAdmin({ role, is_admin: false })).toBe(false);
    }
    expect(isPortalAdmin(null)).toBe(false);
  });
});
