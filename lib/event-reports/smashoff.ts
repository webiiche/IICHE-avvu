import { blank, dateText, dayKey, dayText, edit, esc, facts, grid, list, plural, timeText } from './format';
import { ORGANISERS, type ReportParts } from './page';

type Match = {
  player1_id: string | null; player2_id: string | null; player1_name: string | null; player2_name: string | null; winner_id: string | null;
  games: [number, number][] | null; status: string; stage: string; end_reason: string | null; started_at: string | null; scheduled_at: string | null; created_at?: string;
};
export type SmashoffBundle = {
  settings: { tournament_name: string; venue: string; start_date: string; end_date: string; best_of: number; game_points: number; points_win?: number; points_loss?: number; match_seconds?: number | null };
  players: { id: string; name: string }[];
  matches: Match[];
};

/** Sets won by each player. Some matches were saved as sets won (one "2-1"), not as the points of each set. */
export function setsOf(m: Pick<Match, 'games'>): { won: [number, number]; points: [number, number][] } {
  const g = m.games ?? [];
  if (g.length === 1 && Math.max(...g[0]) <= 2) return { won: g[0], points: [] };
  return { won: [g.filter(([a, b]) => a > b).length, g.filter(([a, b]) => b > a).length], points: g };
}
export function setScore(m: Match) {
  if (m.status !== 'completed') return 'v';
  if (m.end_reason === 'walkover') return 'Walkover';
  const { won, points } = setsOf(m);
  return `${won[0]} – ${won[1]}${points.length ? ` (${points.map(([a, b]) => `${a}–${b}`).join(', ')})` : ''}`;
}

export function summariseSmashoff({ settings, players, matches: rows }: SmashoffBundle) {
  const count = new Map<string, number>();
  const when = (m: Match) => m.started_at ?? m.scheduled_at ?? m.created_at ?? settings.start_date;
  // The round names typed on the website are not even, so the round comes from how many matches the two players had before.
  const matches = rows
    .filter((m) => m.player1_id && m.player2_id)
    .sort((a, b) => Date.parse(when(a)) - Date.parse(when(b)))
    .map((m) => {
      const ids = [m.player1_id as string, m.player2_id as string];
      const no = Math.max(...ids.map((id) => count.get(id) ?? 0)) + 1;
      ids.forEach((id) => count.set(id, no));
      return { ...m, no, round: m.stage === 'final' ? 'Final' : `Round ${no}`, at: when(m), loser_id: m.winner_id ? ids.find((id) => id !== m.winner_id) ?? null : null };
    })
    .sort((a, b) => a.no - b.no || Date.parse(a.at) - Date.parse(b.at));
  const done = matches.filter((m) => m.status === 'completed' && m.winner_id);
  const name = new Map(players.map((p) => [p.id, p.name]));
  const nameOf = (id: string | null) => (id && name.get(id)) || '';
  const final = done.find((m) => m.stage === 'final');
  const rounds = [...new Set(matches.map((m) => m.no))];
  const record = players.map((p) => {
    const own = done.filter((m) => p.id === m.player1_id || p.id === m.player2_id);
    const sets = (mine: boolean) => own.reduce((n, m) => n + setsOf(m).won[(p.id === m.player1_id) === mine ? 0 : 1], 0);
    const won = own.filter((m) => m.winner_id === p.id).length;
    return { name: p.name, played: own.length, won, setsWon: sets(true), setsLost: sets(false), points: won * (settings.points_win ?? 2) + (own.length - won) * (settings.points_loss ?? 0) };
  });
  const most = Math.max(0, ...record.map((r) => r.won));
  const days = [...new Set(done.map((m) => dayKey(m.at)))].sort();
  return {
    name: settings.tournament_name, venue: settings.venue, bestOf: settings.best_of, setPoints: settings.game_points, minutes: Math.round((settings.match_seconds ?? 0) / 60),
    first: days[0] ?? settings.start_date, last: days[days.length - 1] ?? settings.end_date, days: days.length,
    players: players.length, matches, played: done.length, rounds: rounds.length,
    sets: done.reduce((n, m) => n + setsOf(m).won[0] + setsOf(m).won[1], 0),
    qualified: rounds.slice(1).map((no) => {
      const out = new Set(done.filter((m) => m.no < no).map((m) => m.loser_id));
      return { round: matches.find((m) => m.no === no)?.round ?? '', names: players.filter((p) => count.has(p.id) && !out.has(p.id)).map((p) => p.name) };
    }),
    lastRounds: matches.filter((m) => m.no >= rounds.length - 2),
    winner: final ? nameOf(final.winner_id) : null,
    runnerUp: final ? nameOf(final.loser_id) : null,
    // Knocked out in the round just before the final.
    secondRunnersUp: final ? done.filter((m) => m.no === final.no - 1).map((m) => nameOf(m.loser_id)) : [],
    mostWins: { won: most, names: record.filter((r) => most > 0 && r.won === most).map((r) => r.name) },
    // Every match counts, the final too. Level on points: set difference, then sets won.
    table: [...record].sort((a, b) => b.points - a.points || b.setsWon - b.setsLost - (a.setsWon - a.setsLost) || b.setsWon - a.setsWon || a.name.localeCompare(b.name)),
    noSetLost: record.filter((r) => r.won > 0 && r.won === r.played && r.setsLost === 0).map((r) => r.name),
  };
}

export function smashoffReport(bundle: SmashoffBundle, full: boolean): ReportParts {
  const s = summariseSmashoff(bundle);
  const table = (matches: typeof s.matches) => grid(
    [['Round', 'w'], ['Date', 'w'], ['Time', 'w'], ['Player 1', 'r'], ['Sets', 'c'], ['Player 2'], ['Winner']],
    matches.map((m) => [m.round, dayText(m.at), timeText(m.at), esc(m.player1_name), setScore(m), esc(m.player2_name), esc(m.winner_id === m.player1_id ? m.player1_name : m.winner_id ? m.player2_name : '')]),
  );
  const numbers = facts([['Players', s.players], ['Matches played', s.played], ['Rounds', `${s.rounds}, including the final`], ['Sets played', s.sets]]);
  const parts: ReportParts['parts'] = [
    ['Event details', facts([
      ['Event name', esc(s.name)],
      ['Date', s.first === s.last ? dateText(s.first) : `${dateText(s.first)} to ${dateText(s.last)}`],
      ['Venue', esc(s.venue)],
      ['Duration', plural(s.days, 'day')],
    ])],
    ['Organisers', ORGANISERS],
    ['Event description', edit('about',
      `${s.name} was a women's singles badminton tournament held at the ${s.venue}. It was open to students of all departments. ` +
      `The ${s.players} players met in knockout matches: the winner of each match moved on, and the last two players met in the final. ` +
      `Each match was the best of ${s.bestOf} sets of ${s.setPoints} points${s.minutes ? `, with a limit of ${s.minutes} minutes` : ''}.`)],
  ];
  if (!full) {
    parts.push(['Participation', `${numbers}<h3>Players who qualified for each round</h3>
      ${grid([['Round', 'w'], ['Players']], s.qualified.map((q) => [esc(q.round), esc(q.names.join(', '))]))}
      <h3>Matches and results of the last rounds</h3>${table(s.lastRounds)}
      ${s.winner ? `<p class="outcome"><strong>${esc(s.winner)}</strong> won the tournament, with <strong>${esc(s.runnerUp)}</strong> as runner-up.</p>` : ''}`]);
    return { name: s.name, parts };
  }
  parts.push(['Participation', numbers], ['Match details', table(s.matches)], ['Results', facts([
    ['Winner', s.winner ? `<strong>${esc(s.winner)}</strong>` : blank('winner', 'Type the winner here')],
    ['Runner-up', s.runnerUp ? esc(s.runnerUp) : blank('runner', 'Type the runner-up here')],
    ['Second runner-up', s.secondRunnersUp.length ? esc(list(s.secondRunnersUp)) : blank('third', 'Type the second runner-up here')],
    ['Most matches won', `${esc(list(s.mostWins.names))}, ${s.mostWins.won}${s.mostWins.names.length > 1 ? ' each' : ''}`],
    ...(s.noSetLost.length ? [['Won every set', esc(list(s.noSetLost))] as [string, string]] : []),
  ])]);
  return {
    name: s.name, parts,
    conclusion: edit('end', `${s.name} brought together ${s.players} players and completed ${s.played} matches in ${plural(s.days, 'day')}. ${s.winner ? `${s.winner} won the title, with ${s.runnerUp} as runner-up. ` : ''}The organisers thank the players, umpires, volunteers and faculty who made the event possible.`),
  };
}
