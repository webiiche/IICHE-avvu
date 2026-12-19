import { describe, expect, it } from 'vitest';
import { onedriveOpenTargets, type OnedriveAccess } from '@/lib/onedrive-libraries';

function access(overrides: Partial<OnedriveAccess> = {}): OnedriveAccess {
  return {
    isOfficeBearer: false,
    isFaculty: false,
    isAdmin: false,
    executiveRole: null,
    committeeNames: [],
    ...overrides,
  };
}

describe('OneDrive document library access', () => {
  it('includes shared libraries for a Documentation wing member', () => {
    const targets = onedriveOpenTargets(
      access({ committeeNames: ['Documentation and Communications Wing'] }),
    );

    expect(targets.map((folder) => folder.key)).toEqual(
      expect.arrayContaining(['documentation', 'liaison']),
    );
  });

  it('does not duplicate shared libraries', () => {
    const targets = onedriveOpenTargets(
      access({ committeeNames: ['Documentation and Communications Wing'] }),
    );
    const keys = targets.map((folder) => folder.key);

    expect(keys.filter((key) => key === 'documentation')).toHaveLength(1);
    expect(keys.filter((key) => key === 'liaison')).toHaveLength(1);
  });

  it('preserves committee-specific access', () => {
    const targets = onedriveOpenTargets(access({ committeeNames: ['Web Development'] }));
    expect(targets.map((folder) => folder.key)).toContain('web');
  });

  it('does not grant a committee folder to unrelated users', () => {
    const targets = onedriveOpenTargets(access({ committeeNames: ['Event and Logistics'] }));
    expect(targets.map((folder) => folder.key)).not.toContain('web');
  });

  it('preserves leadership-only folders', () => {
    const presidentTargets = onedriveOpenTargets(access({ executiveRole: 'president' }));
    const treasurerTargets = onedriveOpenTargets(access({ executiveRole: 'treasurer' }));

    expect(presidentTargets.map((folder) => folder.key)).toContain('student-chapters');
    expect(treasurerTargets.map((folder) => folder.key)).toContain('iiche-avvu');
  });

  it('does not grant leadership folders to ordinary members', () => {
    const keys = onedriveOpenTargets(access()).map((folder) => folder.key);
    expect(keys).not.toContain('student-chapters');
    expect(keys).not.toContain('iiche-avvu');
  });
});
