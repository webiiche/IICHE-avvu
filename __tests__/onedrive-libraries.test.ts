import { describe, expect, it } from 'vitest';
import { onedriveOpenTargets, type OnedriveAccess } from '@/lib/onedrive-libraries';

function keysFor(overrides: Partial<OnedriveAccess> = {}): string[] {
  return onedriveOpenTargets({
    isOfficeBearer: false,
    isFaculty: false,
    isAdmin: false,
    executiveRole: null,
    committeeNames: [],
    ...overrides,
  }).map((folder) => folder.key);
}

describe('onedriveOpenTargets', () => {
  // Committee names as created in supabase/migrations/289_wings_and_society.sql.
  // Exactly one folder matters: the page only says "OneDrive documents" for a single target.
  it.each([
    ['Documentation and Communications Wing', 'documentation'],
    ['Event and Logistics Wing', 'events'],
    ['K-12 and Industrial Relations Wing', 'k12'],
    ['Multimedia and Content Creation Wing', 'multimedia'],
    ['Public Relations and Human Resources Wing', 'pr'],
    ['Research and Development Wing', 'rnd'],
    ['Web Development Wing', 'web'],
  ])('%s opens only its own folder', (committee, key) => {
    expect(keysFor({ committeeNames: [committee] })).toEqual([key]);
  });

  it('opens the Documentation sharing link for the Documentation wing', () => {
    const [folder] = onedriveOpenTargets({
      isOfficeBearer: false,
      isFaculty: false,
      isAdmin: false,
      committeeNames: ['Documentation and Communications Wing'],
    });
    expect(folder.url).toBe(
      'https://amritavishwavidyapeetham-my.sharepoint.com/:f:/g/personal/cemschair_cb_amrita_edu/IgC7RsxFtY2iRaJs7Wo-DtLDAZd5vYWpPHECWGwvjl1akzo?e=BL84yg',
    );
  });

  it('gives nothing to a login without a matching wing', () => {
    expect(keysFor()).toEqual([]);
    expect(keysFor({ committeeNames: ['AIChE Executive'] })).toEqual([]);
    expect(keysFor({ isAdmin: true })).toEqual([]);
  });

  it('keeps leadership logins on their single parent folder', () => {
    const committeeNames = ['Documentation and Communications Wing'];
    expect(keysFor({ executiveRole: 'president', committeeNames })).toEqual(['student-chapters']);
    expect(keysFor({ executiveRole: 'vice_president', committeeNames })).toEqual(['student-chapters']);
    expect(keysFor({ isFaculty: true, committeeNames })).toEqual(['student-chapters']);
    expect(keysFor({ executiveRole: 'secretary', committeeNames })).toEqual(['iiche-avvu']);
    expect(keysFor({ executiveRole: 'treasurer', committeeNames })).toEqual(['iiche-avvu']);
  });
});
