import { beforeEach, describe, expect, it, vi } from 'vitest';
import { kickoffReport, kickoffScore, kickoffTables, summariseKickoff } from '@/lib/event-reports/kickoff';
import { setScore, smashoffReport, summariseSmashoff } from '@/lib/event-reports/smashoff';
import { isSportsEvent, REPORTS } from '@/lib/event-reports/list';
import { reportPage } from '@/lib/event-reports/page';

const auth = vi.hoisted(() => ({ user: null as null | { id: string; email: string }, profile: null as null | Record<string, unknown> }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: auth.user } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: auth.profile }) }) }) }),
  }),
}));

const T = (id: string, g: string, keeper: string | null = null) => ({ id, name: `Team ${id}`, approved: true, group_name: g, captain_name: `Cap ${id}`, keeper_player_id: keeper, players: [{ id: `${id}1`, name: `Player ${id}` }] });
const goal = (t: string) => ({ player_id: `${t}1`, player_name: `Player ${t}`, team_id: t });
const K = (id: string, round: string, a: string, b: string, x: number, y: number, w: string | null, o = {}) => ({
  id, round, group_name: round === 'group' ? 'Group A' : null, team1_id: a, team2_id: b, team1_name: `Team ${a}`, team2_name: `Team ${b}`,
  team1_score: x, team2_score: y, completed: true, winner_team_id: w, match_date: '2026-12-28T04:00:00+00:00', goals: [] as ReturnType<typeof goal>[], ...o });
const kickoff = () => ({
  settings: { tournament_name: 'Cup', venue: 'Main ground', start_date: '2026-12-28T03:30:00Z', end_date: '2026-12-30T13:00:00Z', playing_count: 7, squad_limit: 10, half_duration_seconds: 600, winner_team_id: 'a', runner_up_team_id: 'b' },
  teams: [T('a', 'Group A', 'a1'), T('b', 'Group A'), T('c', 'Group B'), T('d', 'Group B'), { ...T('x', 'Group B'), approved: false }],
  matches: [
    K('g', 'group', 'a', 'b', 0, 0, null),
    K('s1', 'semifinal', 'a', 'c', 1, 1, 'a', { penalty_team1_score: 4, penalty_team2_score: 2, goals: [goal('a'), goal('c')] }),
    K('s2', 'semifinal', 'b', 'd', 1, 0, 'b', { goals: [goal('b')] }),
    K('f', 'final', 'a', 'b', 1, 0, 'a', { goals: [goal('a')], match_date: '2026-12-30T11:00:00Z' }),
  ],
});
let minute = 0;
const S = (a: string, b: string, w: string, games: [number, number][], o = {}) => ({ player1_id: a, player2_id: b, player1_name: `P${a}`, player2_name: `P${b}`, winner_id: w, games, status: 'completed', stage: 'group', end_reason: null, started_at: new Date(Date.UTC(2026, 11, 29, 4, minute++)).toISOString(), scheduled_at: null, ...o });
const smashoff = () => ({
  settings: { tournament_name: 'Cup', venue: 'Court', start_date: '2026-12-28T03:30:00Z', end_date: '2026-12-30T13:00:00Z', best_of: 3, game_points: 15, match_seconds: 1800 },
  players: ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, name: `P${id}` })),
  // Three first matches, one player with a free pass, then the final.
  matches: [S('a', 'b', 'a', [[2, 0]], { end_reason: 'ended' }), S('c', 'd', 'c', [[2, 1]], { end_reason: 'ended' }), S('e', 'f', 'e', [[15, 9], [15, 3]]),
    S('c', 'e', 'c', [[15, 11], [15, 5]]), S('a', 'c', 'a', [[15, 10], [17, 15]], { stage: 'final', started_at: '2026-12-30T05:00:00Z' })],
});
const titles = (r: { parts: [string, string][]; conclusion?: string }) => [...r.parts.map((p) => p[0]), r.conclusion ? 'has conclusion' : 'no conclusion'];

describe('Kick Off report', () => {
  it('works out the numbers, places, scorer and keeper', () => {
    const s = summariseKickoff(kickoff());
    expect([s.teams, s.players, s.played, s.groupPlayed, s.goals, s.days]).toEqual([4, 4, 4, 1, 4, 3]);
    expect([s.winner, s.runnerUp, s.secondRunnersUp]).toEqual(['Team a', 'Team b', ['Team c', 'Team d']]);
    expect(s.topScorers).toEqual([{ name: 'Player a', team: 'Team a', goals: 2 }]);
    expect(s.bestKeepers.map((k) => k.keeper)).toEqual(['Player a']);
    expect(kickoffScore(kickoff().matches[1])).toBe('1 – 1 (4 – 2 on penalties)');
  });
  it('a third-place match gives one second runner-up', () => {
    const d = kickoff();
    d.matches.push(K('t', 'third_place', 'c', 'd', 0, 1, 'd'));
    expect(summariseKickoff(d).secondRunnersUp).toEqual(['Team d']);
  });
  it('has the asked parts and never lets a team name add code', () => {
    const d = kickoff();
    d.teams[0].name = d.matches[3].team1_name = '<script>x';
    expect(titles(kickoffReport(d, false))).toEqual(['Event details', 'Organisers', 'Event description', 'Participation', 'no conclusion']);
    expect(titles(kickoffReport(d, true))).toEqual(['Event details', 'Organisers', 'Event description', 'Participation', 'Match details', 'Results', 'has conclusion']);
    expect(reportPage(REPORTS[1], kickoffReport(d, true))).not.toContain('<script>x');
  });
});

describe('Smash Off report', () => {
  it('reads both ways a score was saved', () => {
    const m = smashoff().matches;
    expect(setScore(m[1])).toBe('2 – 1');
    expect(setScore(m[4])).toBe('2 – 0 (15–10, 17–15)');
  });
  it('works out rounds, qualifiers and places', () => {
    const s = summariseSmashoff(smashoff());
    expect(s.matches.map((m) => m.round)).toEqual(['Round 1', 'Round 1', 'Round 1', 'Round 2', 'Final']);
    expect(s.qualified).toEqual([{ round: 'Round 2', names: ['Pa', 'Pc', 'Pe'] }, { round: 'Final', names: ['Pa', 'Pc'] }]);
    expect([s.winner, s.runnerUp, s.secondRunnersUp, s.sets, s.days, s.noSetLost]).toEqual(['Pa', 'Pc', ['Pe'], 11, 2, ['Pa']]);
    expect(titles(smashoffReport(smashoff(), true))).toEqual(['Event details', 'Organisers', 'Event description', 'Participation', 'Match details', 'Results', 'has conclusion']);
  });
});

it('finds the event folder the reports belong in', () => {
  expect(["KICK OFF '26", 'Kick-Off ’26 & Smash-Off ’26', 'kickoff 2026'].every(isSportsEvent)).toBe(true);
  expect(["KICK OFF '25", 'Kick Off meeting', 'Smash Off', null].some(isSportsEvent)).toBe(false);
});

describe('who can open the reports', () => {
  const open = async (report = 'kickoff') => (await import('@/app/dashboard/documents/sports-report/route')).GET(new Request(`http://localhost/dashboard/documents/sports-report?report=${report}`));
  const read = vi.fn();
  beforeEach(() => {
    read.mockReset().mockImplementation(async (url: string) => Response.json(String(url).includes('smashoff') ? smashoff() : kickoff()));
    vi.stubGlobal('fetch', read);
  });
  it.each([
    ['a visitor', null, null, '/login'],
    ['someone not approved yet', { id: 'n', email: 'n@x.in' }, { approved: false, role: 'student' }, '/dashboard'],
    ['a hiring applicant', { id: 'h', email: 'h@x.in' }, { approved: true, hiring_portal_only: true }, '/dashboard'],
    ['the public demo login', { id: 'd', email: 'demo@iiche-avvu.local' }, { approved: true }, '/dashboard'],
  ])('sends %s away without reading anything', async (_who, user, profile, to) => {
    Object.assign(auth, { user, profile });
    const res = await open();
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location') as string).pathname).toBe(to);
    expect(read).not.toHaveBeenCalled();
  });
  it('shows any member each report, and says so when the results cannot be loaded', async () => {
    Object.assign(auth, { user: { id: 'm', email: 'm@x.in' }, profile: { approved: true, role: 'student' } });
    for (const r of REPORTS) {
      const res = await open(r.id);
      expect(res.status).toBe(200);
      expect(await res.text()).toContain('1. Event details');
    }
    read.mockRejectedValue(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await open();
    expect(res.status).toBe(502);
    expect(await res.text()).toContain('could not be loaded');
  });
});

describe('points tables', () => {
  it('Kick Off: three points for a win and one for a draw, by goal difference, group matches only', () => {
    const d = kickoff();
    d.matches.push(K('g2', 'group', 'c', 'd', 3, 1, 'c'));
    expect(kickoffTables(d).map((g) => [g.group, g.rows.map((r) => [r.name, r.played, r.won, r.drawn, r.lost, r.points])])).toEqual([
      ['Group A', [['Team a', 1, 0, 1, 0, 1], ['Team b', 1, 0, 1, 0, 1]]],
      ['Group B', [['Team c', 1, 1, 0, 0, 3], ['Team d', 1, 0, 0, 1, 0]]],
    ]);
  });
  it('Smash Off: every match counts and the winner comes first', () => {
    expect(summariseSmashoff(smashoff()).table.slice(0, 2).map((r) => [r.name, r.played, r.won, r.setsWon, r.setsLost, r.points])).toEqual([['Pa', 2, 2, 4, 0, 4], ['Pc', 3, 2, 4, 3, 4]]);
  });
});
