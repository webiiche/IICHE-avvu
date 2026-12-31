import { blank, dateText, dayKey, dayText, edit, esc, facts, grid, list, plural, timeText } from './format';
import { ORGANISERS, type ReportParts } from './page';

type Goal = { player_id: string | null; player_name: string | null; team_id: string };
type Match = {
  id: string; round: string; group_name: string | null; match_date: string; completed: boolean; winner_team_id: string | null;
  team1_id: string; team2_id: string; team1_name: string; team2_name: string; team1_score: number; team2_score: number;
  penalty_team1_score?: number | null; penalty_team2_score?: number | null; goals?: Goal[] | null;
};
type Team = { id: string; name: string; approved: boolean; group_name: string | null; captain_name: string | null; keeper_player_id?: string | null; players: { id: string; name: string }[] };
export type KickoffBundle = {
  settings: {
    tournament_name: string; venue: string; start_date: string; end_date: string; playing_count: number; squad_limit: number;
    half_duration_seconds: number; points_win?: number; points_draw?: number; points_loss?: number; winner_team_id: string | null; runner_up_team_id: string | null;
  };
  teams: Team[];
  matches: Match[];
};

export const ROUNDS: Record<string, string> = { group: 'Group stage', quarterfinal: 'Quarter-final', semifinal: 'Semi-final', third_place: 'Third place', final: 'Final' };

export function summariseKickoff({ settings, teams: all, matches: rows }: KickoffBundle) {
  const teams = all.filter((t) => t.approved);
  const team = new Map(teams.map((t) => [t.id, t]));
  const nameOf = (id: string | null) => (id ? team.get(id)?.name ?? null : null);
  const matches = [...rows].sort((a, b) => Date.parse(a.match_date) - Date.parse(b.match_date));
  const played = matches.filter((m) => m.completed);

  const scorers = new Map<string, { name: string; team: string; goals: number }>();
  for (const g of played.flatMap((m) => m.goals ?? [])) {
    if (!g.player_id) continue;
    const s = scorers.get(g.player_id) ?? { name: g.player_name ?? '', team: nameOf(g.team_id) ?? '', goals: 0 };
    s.goals += 1;
    scorers.set(g.player_id, s);
  }
  const most = Math.max(0, ...[...scorers.values()].map((s) => s.goals));

  // Most matches without a goal against, then the fewest goals a match. Shoot-out kicks are not counted.
  const defence = teams
    .map((t) => {
      const against = played.filter((m) => m.team1_id === t.id || m.team2_id === t.id).map((m) => (m.team1_id === t.id ? m.team2_score : m.team1_score));
      return {
        keeper: t.players.find((p) => p.id === t.keeper_player_id)?.name ?? null, team: t.name, matches: against.length,
        conceded: against.reduce((a, b) => a + b, 0), cleanSheets: against.filter((n) => n === 0).length,
      };
    })
    .filter((k) => k.matches)
    .sort((a, b) => b.cleanSheets - a.cleanSheets || a.conceded / a.matches - b.conceded / b.matches);
  const keepers = defence.filter((k) => k.keeper);

  const knockout = matches.filter((m) => m.round !== 'group');
  const firstRound = ['quarterfinal', 'semifinal', 'final'].find((r) => knockout.some((m) => m.round === r));
  const third = played.find((m) => m.round === 'third_place');
  return {
    name: settings.tournament_name, venue: settings.venue, start: settings.start_date, end: settings.end_date,
    days: Math.round((Date.parse(dayKey(settings.end_date)) - Date.parse(dayKey(settings.start_date))) / 864e5) + 1,
    playing: settings.playing_count, squad: settings.squad_limit, halfMinutes: settings.half_duration_seconds / 60,
    teams: teams.length, groups: new Set(teams.map((t) => t.group_name).filter(Boolean)).size, players: teams.reduce((n, t) => n + t.players.length, 0),
    matches, knockout, played: played.length, groupPlayed: played.filter((m) => m.round === 'group').length,
    goals: played.reduce((n, m) => n + m.team1_score + m.team2_score, 0),
    qualified: knockout
      .filter((m) => m.round === firstRound)
      .flatMap((m) => [team.get(m.team1_id), team.get(m.team2_id)])
      .filter((t): t is Team => !!t)
      .sort((a, b) => (a.group_name ?? '').localeCompare(b.group_name ?? '') || a.name.localeCompare(b.name)),
    winner: nameOf(settings.winner_team_id), winnerCaptain: (settings.winner_team_id && team.get(settings.winner_team_id)?.captain_name) || null,
    runnerUp: nameOf(settings.runner_up_team_id),
    // Without a third-place match, both teams that lost a semi-final are second runners-up.
    secondRunnersUp: third
      ? [nameOf(third.winner_team_id) ?? ''].filter(Boolean)
      : played.filter((m) => m.round === 'semifinal' && m.winner_team_id).map((m) => (m.winner_team_id === m.team1_id ? m.team2_name : m.team1_name)),
    topScorers: [...scorers.values()].filter((s) => s.goals === most),
    bestDefence: defence.slice(0, 3),
    bestKeepers: keepers.filter((k) => k.cleanSheets === keepers[0].cleanSheets && k.conceded / k.matches === keepers[0].conceded / keepers[0].matches),
  };
}

/** The points table of each group. Level on points: goal difference, then goals scored. */
export function kickoffTables({ settings, teams, matches }: KickoffBundle) {
  const { points_win: win = 3, points_draw: draw = 1, points_loss: loss = 0 } = settings;
  const rows = teams.filter((t) => t.approved && t.group_name).map((t) => {
    const own = matches.filter((m) => m.completed && m.round === 'group' && (m.team1_id === t.id || m.team2_id === t.id));
    const goals = own.map((m) => (m.team1_id === t.id ? [m.team1_score, m.team2_score] : [m.team2_score, m.team1_score]));
    const won = goals.filter(([a, b]) => a > b).length;
    const drawn = goals.filter(([a, b]) => a === b).length;
    const scored = goals.reduce((n, [a]) => n + a, 0);
    const conceded = goals.reduce((n, [, b]) => n + b, 0);
    const lost = own.length - won - drawn;
    return { id: t.id, name: t.name, group: t.group_name as string, played: own.length, won, drawn, lost, scored, conceded, points: won * win + drawn * draw + lost * loss };
  });
  rows.sort((a, b) => b.points - a.points || b.scored - b.conceded - (a.scored - a.conceded) || b.scored - a.scored || a.name.localeCompare(b.name));
  return [...new Set(rows.map((r) => r.group))].sort().map((group) => ({ group, rows: rows.filter((r) => r.group === group) }));
}

export function kickoffScore(m: Match) {
  if (!m.completed) return 'v';
  const [a, b] = [m.penalty_team1_score || 0, m.penalty_team2_score || 0];
  return `${m.team1_score} – ${m.team2_score}${a + b > 0 ? ` (${a} – ${b} on penalties)` : ''}`;
}
const winnerOf = (m: Match) => (!m.completed ? '' : m.winner_team_id === m.team1_id ? m.team1_name : m.winner_team_id === m.team2_id ? m.team2_name : 'Draw');

function matchTable(matches: Match[], first: 'group' | 'round') {
  const mark = (m: Match) => esc(first === 'group' ? (m.group_name ?? '').replace('Group ', '') : ROUNDS[m.round] ?? m.round);
  return grid(
    [[first === 'group' ? 'Group' : 'Round', 'w'], ['Date', 'w'], ['Time', 'w'], ['Team 1', 'r'], ['Score', 'c'], ['Team 2'], ['Winner']],
    matches.map((m) => [mark(m), dayText(m.match_date), timeText(m.match_date), esc(m.team1_name), kickoffScore(m), esc(m.team2_name), esc(winnerOf(m))]),
  );
}

export function kickoffReport(bundle: KickoffBundle, full: boolean): ReportParts {
  const s = summariseKickoff(bundle);
  const numbers = facts([
    ['Teams', `${s.teams}, in ${s.groups} groups`],
    ['Players', s.players],
    ['Matches played', `${s.played} (${s.groupPlayed} group matches and ${s.played - s.groupPlayed} knockout matches)`],
    ['Goals scored', s.goals],
  ]);
  const parts: ReportParts['parts'] = [
    ['Event details', facts([['Event name', esc(s.name)], ['Date', `${dateText(s.start)} to ${dateText(s.end)}`], ['Venue', esc(s.venue)], ['Duration', plural(s.days, 'day')]])],
    ['Organisers', ORGANISERS],
    ['Event description', edit('about',
      `${s.name} was a ${s.playing} vs ${s.playing} football tournament held at the ${s.venue.charAt(0).toLowerCase()}${s.venue.slice(1)} over ${plural(s.days, 'day')}. ` +
      `It was open to students of all departments. Each team registered ${s.squad} players: ${s.playing} on the field and ${s.squad - s.playing} rolling substitutes. ` +
      `Each match had two halves of ${s.halfMinutes} minutes. The ${s.teams} teams were drawn into ${s.groups} groups, and each team played the others in its group. ` +
      `The best ${s.qualified.length} teams moved on to the knockout rounds, which ended with the final on ${dateText(s.end)}.`)],
  ];
  if (!full) {
    parts.push(['Participation', `${numbers}<h3>Teams that qualified for the knockout rounds</h3>
      ${grid([['Group', 'w'], ['Team'], ['Captain']], s.qualified.map((t) => [esc(t.group_name), esc(t.name), esc(t.captain_name)]))}
      <h3>Knockout matches and results</h3>${matchTable(s.knockout, 'round')}
      ${s.winner ? `<p class="outcome"><strong>${esc(s.winner)}</strong> won the tournament${s.runnerUp ? `, with <strong>${esc(s.runnerUp)}</strong> as runners-up` : ''}.</p>` : ''}`]);
    return { name: s.name, parts };
  }
  const keepers = s.bestKeepers.map((k) => `${esc(k.keeper)} (${esc(k.team)}), ${k.cleanSheets} of ${k.matches} matches without a goal against`).join('<br>');
  parts.push(
    ['Participation', numbers],
    ['Match details', `<h3>Group stage</h3>${matchTable(s.matches.filter((m) => m.round === 'group'), 'group')}<h3>Knockout rounds</h3>${matchTable(s.knockout, 'round')}`],
    ['Results', facts([
      ['Winners', s.winner ? `<strong>${esc(s.winner)}</strong>${s.winnerCaptain ? `, captain ${esc(s.winnerCaptain)}` : ''}` : blank('winner', 'Type the winners here')],
      ['Runners-up', s.runnerUp ? esc(s.runnerUp) : blank('runner', 'Type the runners-up here')],
      ['Second runners-up', s.secondRunnersUp.length ? esc(list(s.secondRunnersUp)) : blank('third', 'Type the team here')],
      [s.topScorers.length > 1 ? 'Highest goal scorers' : 'Highest goal scorer', s.topScorers.map((p) => `${esc(p.name)} (${esc(p.team)}), ${plural(p.goals, 'goal')}`).join('<br>')],
      ['Best keepers', keepers || blank('keeper', 'Type the best keepers here')],
    ]) + (keepers ? '' : `<p class="screen-only hint">To help you choose, the teams that let in the fewest: ${esc(s.bestDefence.map((k) => `${k.team} (${k.cleanSheets} of ${k.matches} matches without a goal against, ${k.conceded} let in)`).join('; '))}.</p>`)],
  );
  return {
    name: s.name, parts,
    conclusion: edit('end', `${s.name} brought together ${s.players} players in ${s.teams} teams and completed ${s.played} matches in ${plural(s.days, 'day')}. ` +
      (s.winner && s.runnerUp ? `${s.winner} won the title, with ${s.runnerUp} as runners-up. ` : '') +
      'The organisers thank the players, referees, volunteers and faculty who made the event possible.'),
  };
}
