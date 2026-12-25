import { describe, expect, it } from 'vitest';
import { parseKickoffTeamFromFormResponse } from '@/lib/kickoff';
import { captainBadge, splitNameRoll } from '@/lib/kickoff-roster';

/** The questions of the live Kick Off form, with made-up people. */
const answers = {
  'Team Name': 'Red Test',
  'Team Captain Name and Roll no ': 'Arun  CB.EN.U4ECE24001',
  'Mobile Number': '9000000001',
  Email: 'a@example.test',
  'Vice - Captain Name  and  Roll no ': 'Bala KS CB.SC.U4CYS24002',
  'Vice - Captain Mob - No': '9000000002',
  'Substitute - 1  Name and Roll no ': 'Sub One Cb.en.u4mee24008',
  'Substitute - 2  Name and Roll no ': 'Sub Two CB.EN.U4MEE24009',
  'Substitute - 3  Name and Roll no ': 'Sub Three CB.EN.U4MEE24010',
  'Player - 3   Name and Roll no ': 'P Three, CB.EN.U4CHE24003',
  'Player - 4  Name and Roll no ': 'P Four CB.EN.U4CHE24004',
  'Player - 5   Name and Roll no ': 'P Five CB.EN.U4CHE24005',
  'Player - 6  Name and Roll no ': 'P Six CB.EN.U4CHE24006',
  'Player - 7  Name and Roll no ': 'P Seven CB.EN.U4CHE24007',
};
const names = (r: Record<string, string>) => parseKickoffTeamFromFormResponse(r).players.map((p) => p.name);

describe('kick off squad from the registration form', () => {
  it('lists captain, vice captain, players 3 to 7, then the substitutes', () => {
    const t = parseKickoffTeamFromFormResponse(answers);
    expect(t.players.filter((p) => p.role_type === 'starter').map((p) => p.name)).toEqual(['Arun', 'Bala KS', 'P Three', 'P Four', 'P Five', 'P Six', 'P Seven']);
    expect(t.players.filter((p) => p.role_type === 'sub').map((p) => p.name)).toEqual(['Sub One', 'Sub Two', 'Sub Three']);
    expect([t.teamName, t.captainName, t.captainRoll, t.viceCaptainName, t.captainEmail]).toEqual(['Red Test', 'Arun', 'CB.EN.U4ECE24001', 'Bala KS', 'a@example.test']);
    expect(t.players[7].roll_number).toBe('CB.EN.U4MEE24008');
  });
  it('splits names and roll numbers written in different ways', () => {
    for (const a of ['Asha R - CB.EN.U4CHE24001', 'Asha R (CB.EN.U4CHE24001)', 'CB.EN.U4CHE24001 Asha R', 'Asha R, roll no: CB.EN.U4CHE24001', 'Asha R CB EN U4 CHE 24001'])
      expect(splitNameRoll(a).name).toBe('Asha R');
    expect(splitNameRoll('Asha R')).toEqual({ name: 'Asha R', roll: '' });
    expect(splitNameRoll('nil').name).toBe('');
  });
  it('still reads forms with separate or list questions', () => {
    expect(names({ 'Vice Captain': 'Bala', Name: 'Arun', Players: '1. Chan\n2. Dev, Eli' })).toEqual(['Arun', 'Bala', 'Chan', 'Dev', 'Eli']);
    expect(names({ 'Captain Name': 'Arun', 'Team mate - 2': 'Bala K', 'Vice captain': 'bala  k.' })).toHaveLength(2);
    expect(parseKickoffTeamFromFormResponse({ 'Captain Name': 'Arun', 'Player - 3 Name': 'Chan', VC: 'Player 3' }).viceCaptainName).toBe('Chan');
  });
  it('gives C and VC badges', () => {
    const team = { captain_name: 'Arun', vice_captain_name: 'Bala K' };
    expect(['arun', 'BALA K', 'Chan'].map((n) => captainBadge(team, n))).toEqual(['C', 'VC', null]);
    expect(captainBadge({}, '')).toBeNull();
  });
});
