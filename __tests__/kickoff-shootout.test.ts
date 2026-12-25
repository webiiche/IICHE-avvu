import { describe, expect, it } from 'vitest';
import { computeKickoffStandings, matchWinnerId, shootoutState, type KickoffMatch } from '@/lib/kickoff';

/** "a+" is a goal by team a, "b-" a miss by team b. */
const kicks = (text: string) =>
  text.split(' ').filter(Boolean).map((k, i) => ({ id: String(i), team_id: k[0], scored: k[1] === '+' }));
const state = (text: string, per = 5) => shootoutState(kicks(text), 'a', 'b', per);
const FOUR_ALL = 'a+ b+ a+ b+ a+ b+ a+ b+ a- b-';

const match = (over: Partial<KickoffMatch>): KickoffMatch => ({
  id: 'm', team1_id: 'a', team2_id: 'b', team1_score: 1, team2_score: 1, match_date: '', round: 'group', status: 'completed', completed: true, ...over,
});

describe('Kick Off shootout', () => {
  it('is undecided at the start', () => {
    expect(state('')).toMatchObject({ winnerTeamId: null, suddenDeath: false, canKick1: true, canKick2: true });
  });
  it('ends early once the other team cannot catch up', () => {
    expect(state('a+ b- a+ b- a+').winnerTeamId).toBeNull();
    expect(state('a+ b- a+ b- a+ b-').winnerTeamId).toBe('a');
  });
  it('goes to sudden death when level after the regular kicks', () => {
    expect(state(FOUR_ALL)).toMatchObject({ winnerTeamId: null, suddenDeath: true, canKick1: true, canKick2: true });
  });
  it('waits for both kicks of a sudden-death round, whoever goes first', () => {
    expect(state(`${FOUR_ALL} a+`)).toMatchObject({ winnerTeamId: null, canKick1: false, canKick2: true });
    expect(state(`${FOUR_ALL} a+ b-`).winnerTeamId).toBe('a');
    expect(state(`${FOUR_ALL} b- a+`).winnerTeamId).toBe('a');
    expect(state(`${FOUR_ALL} a+ b+`).winnerTeamId).toBeNull();
    expect(state(`${FOUR_ALL} a- b- a- b+`)).toMatchObject({ winnerTeamId: 'b', canKick1: false, canKick2: false });
  });
  it('uses the penalties-per-team setting', () => {
    expect(state('a+ b-', 1).winnerTeamId).toBe('a');
  });
});

describe('Kick Off results', () => {
  const teams = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  it('takes the match winner from the score first', () => {
    expect(matchWinnerId(match({ team2_score: 2, penalty_kicks: kicks('a+ b-') }), 1)).toBe('b');
  });
  it('gives the shootout winner a win and keeps shootout goals out of goal difference', () => {
    const rows = computeKickoffStandings(teams, [match({ penalty_kicks: kicks(`${FOUR_ALL} a- b+`) })], { pointsWin: 2, pointsLoss: 0 });
    expect(rows[0]).toMatchObject({ teamId: 'b', played: 1, won: 1, lost: 0, gf: 1, ga: 1, points: 2 });
    expect(rows[1]).toMatchObject({ teamId: 'a', played: 1, won: 0, lost: 1, points: 0 });
  });
  it('does not count a level match until it is decided', () => {
    expect(computeKickoffStandings(teams, [match({})])[0].played).toBe(0);
  });
});
