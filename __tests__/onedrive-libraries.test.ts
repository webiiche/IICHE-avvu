import { describe, expect, it } from 'vitest';
import { ONEDRIVE_LIBRARIES, onedriveOpenTargets, type OnedriveAccess } from '@/lib/onedrive-libraries';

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
  it('shows shared OneDrive libraries to users without committee-specific membership', () => {
    const targets = onedriveOpenTargets(access());
    expect(targets.map((folder) => folder.key)).toEqual(
      expect.arrayContaining(['documentation', 'liaison']),
    );
  });

  it('shows Documentation and Communications for the Documentation wing executive', () => {
    const targets = onedriveOpenTargets(
      access({
        isOfficeBearer: true,
        committeeNames: ['Documentation and Communications Wing'],
      }),
    );
    expect(targets.map((folder) => folder.key)).toContain('documentation');
  });

  it('does not duplicate shared libraries for Documentation wing members', () => {
    const targets = onedriveOpenTargets(
      access({ committeeNames: ['Documentation and Communications Wing'] }),
    );
    const keys = targets.map((folder) => folder.key);
    expect(keys.filter((key) => key === 'documentation')).toHaveLength(1);
    expect(keys.filter((key) => key === 'liaison')).toHaveLength(1);
  });

  it('preserves committee-specific OneDrive access', () => {
    const targets = onedriveOpenTargets(
      access({ committeeNames: ['Web Development'] }),
    );
    expect(targets.map((folder) => folder.key)).toContain('web');
  });

  it('keeps leadership folder access', () => {
    const targets = onedriveOpenTargets(
      access({ executiveRole: 'secretary' }),
    );
    expect(targets.map((folder) => folder.key)).toEqual(
      expect.arrayContaining(['iiche-avvu', 'documentation', 'liaison']),
    );
  });

  it('keeps every configured library URL intact', () => {
    for (const library of ONEDRIVE_LIBRARIES) {
      expect(library.url).toMatch(/^https:\/\/amritavishwavidyapeetham-my\.sharepoint\.com\//);
    }
  });
});
