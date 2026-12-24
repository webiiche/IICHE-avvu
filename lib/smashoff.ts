/** Smash Off: women's singles badminton. Shared types, scoring rules and labels. The database (348) enforces the same rules. */

/** Smash Off's own public address (see next.config.js). */
export const SMASHOFF_SITE_URL = 'https://smashoff.iicheavvu.in';

export const SMASHOFF_HOSTS = 'Aagneya Club with IIChE AVVU Student Chapter';

/** "/smashoff/players" is "/players" on Smash Off's own address. */
export function smashoffPath(path: string, ownSite: boolean): string {
  return ownSite ? path.replace(/^\/smashoff/, '') || '/' : path;
}

/** "First to 3 sets, 20 points a set" */
export function smashoffFormat(s: { best_of: number; game_points: number }): string {
  return `${s.best_of === 1 ? 'One set' : `First to ${Math.ceil(s.best_of / 2)} sets`}, ${s.game_points} points a set`;
}

export type SmashoffPlayerStatus = 'pending' | 'approved' | 'rejected';

export type SmashoffPlayer = {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  roll_number?: string | null;
  group_name?: string | null;
  form_response_id?: string | null;
  status: SmashoffPlayerStatus;
  created_at?: string;
};

export type SmashoffMatchStatus = 'scheduled' | 'live' | 'completed';

export type SmashoffStage = 'group' | 'knockout' | 'quarterfinal' | 'semifinal' | 'final';

export type SmashoffMatch = {
  id: string;
  round: number;
  court: string | null;
  scheduled_at: string | null;
  player1_id: string | null;
  player2_id: string | null;
  games: [number, number][];
  status: SmashoffMatchStatus;
  winner_id: string | null;
  stage?: SmashoffStage;
  group_name?: string | null;
  player1_name?: string | null;
  player2_name?: string | null;
  points?: [number, number];
  server?: 1 | 2 | null;
  seq?: number;
  toss_winner?: 1 | 2 | null;
  toss_choice?: 'serve' | 'receive' | 'side' | null;
  toss_at?: string | null;
  players_confirmed_at?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  break_kind?: 'interval' | 'game' | null;
  break_until?: string | null;
  end_reason?: 'retired' | 'walkover' | null;
  created_at?: string;
  updated_at?: string;
};

export type SmashoffSettings = {
  is_active: boolean;
  registration_open: boolean;
  tournament_name: string;
  description: string | null;
  venue: string | null;
  start_date: string | null;
  end_date: string | null;
  registration_form_id: string | null;
  points_win: number;
  points_loss: number;
  best_of: number;
  game_points: number;
  max_points: number;
  interval_seconds: number;
  game_break_seconds: number;
  topper_player_id: string | null;
  topper_note: string | null;
  winner_player_id: string | null;
  runner_up_player_id: string | null;
  second_runner_up_player_id?: string | null;
  winner_note: string | null;
};

export type SmashoffBundle = {
  server_time: string;
  settings: SmashoffSettings;
  form: { id: string; title: string; is_active: boolean; fee_paise: number } | null;
  pending_count: number;
  players: SmashoffPlayer[];
  matches: SmashoffMatch[];
};

export const SMASHOFF_CATEGORY = "Women's Singles";
export const SMASHOFF_GAME_POINTS = 21;
export const SMASHOFF_MAX_POINTS = 30;

/** Badminton game: first to 21 with a 2-point lead, and at 29-29 the next point wins (30-29). */
export function isValidSmashoffGame(a: number, b: number, target = SMASHOFF_GAME_POINTS, cap = SMASHOFF_MAX_POINTS): boolean {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  if (lo < 0 || lo === hi || hi < target || hi > cap) return false;
  if (hi === target) return hi === cap || hi - lo >= 2;
  return hi - lo === 2 || (hi === cap && hi - lo === 1);
}

/** Which side (1 or 2) won this finished game, or null if it is a draw. */
export function gameWonBy(a: number, b: number): 1 | 2 | null {
  return a === b ? null : a > b ? 1 : 2;
}

/** Finished games won by each side. The winner is the first to take most of the games (2 in a best of 3). */
export function matchWinnerGames(games: [number, number][], bestOf = 3): {
  games1: number;
  games2: number;
  winner: 1 | 2 | null;
} {
  let games1 = 0;
  let games2 = 0;
  for (const [a, b] of games) {
    const w = gameWonBy(a, b);
    if (w === 1) games1 += 1;
    else if (w === 2) games2 += 1;
  }
  const need = Math.floor(bestOf / 2) + 1;
  const winner = games1 >= need ? 1 : games2 >= need ? 2 : null;
  return { games1, games2, winner };
}

export type SmashoffStanding = {
  playerId: string;
  name: string;
  played: number;
  won: number;
  lost: number;
  gamesFor: number;
  gamesAgainst: number;
  pointsFor: number;
  pointsAgainst: number;
  groupName: string;
  points: number;
};

/**
 * Points table. With group matches it counts only those, like the Kick Off table; otherwise every match.
 * Ties: game difference, then rally point difference.
 */
export function computeSmashoffStandings(
  players: SmashoffPlayer[],
  matches: SmashoffMatch[],
  scoring: { win?: number; loss?: number } = {},
): SmashoffStanding[] {
  const win = scoring.win ?? 2;
  const loss = scoring.loss ?? 0;
  const groupOnly = matches.some((m) => m.stage === 'group');
  const table = new Map<string, SmashoffStanding>();
  for (const p of players) {
    if (p.status !== 'approved') continue;
    table.set(p.id, {
      playerId: p.id,
      name: p.name,
      played: 0,
      won: 0,
      lost: 0,
      gamesFor: 0,
      gamesAgainst: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      groupName: p.group_name || 'Group A',
      points: 0,
    });
  }
  for (const m of matches) {
    if (m.status !== 'completed' || !m.winner_id) continue;
    if (groupOnly && m.stage !== 'group') continue;
    // A bye has one player, so it is not a played match. A walkover is.
    const s1 = m.player1_id ? table.get(m.player1_id) : undefined;
    const s2 = m.player2_id ? table.get(m.player2_id) : undefined;
    if (!s1 || !s2) continue;
    const { games1, games2 } = matchWinnerGames(m.games || []);
    s1.played += 1;
    s2.played += 1;
    s1.gamesFor += games1;
    s1.gamesAgainst += games2;
    s2.gamesFor += games2;
    s2.gamesAgainst += games1;
    for (const [a, b] of m.games || []) {
      s1.pointsFor += a;
      s1.pointsAgainst += b;
      s2.pointsFor += b;
      s2.pointsAgainst += a;
    }
    if (m.winner_id === s1.playerId) {
      s1.won += 1;
      s2.lost += 1;
      s1.points += win;
      s2.points += loss;
    } else {
      s2.won += 1;
      s1.lost += 1;
      s2.points += win;
      s1.points += loss;
    }
  }
  return [...table.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.gamesFor - b.gamesAgainst - (a.gamesFor - a.gamesAgainst) ||
      b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst) ||
      b.gamesFor - a.gamesFor ||
      a.name.localeCompare(b.name),
  );
}

/** Human-readable games summary, e.g. "21-15, 18-21, 21-10". */
export function formatSmashoffGames(games: [number, number][] | null | undefined): string {
  if (!games || games.length === 0) return '—';
  return games.map(([a, b]) => `${a}-${b}`).join(', ');
}

/** Knockout stage for the number of players still in: 2 is the final, up to 4 the semifinal, up to 8 the quarterfinal. */
export function knockoutStage(playersLeft: number): SmashoffStage {
  if (playersLeft <= 2) return 'final';
  if (playersLeft <= 4) return 'semifinal';
  if (playersLeft <= 8) return 'quarterfinal';
  return 'knockout';
}

export function smashoffStageLabel(m: Pick<SmashoffMatch, 'stage' | 'round' | 'group_name'>): string {
  if (m.stage === 'group') return m.group_name || 'Group stage';
  if (m.stage === 'quarterfinal') return 'Quarterfinal';
  if (m.stage === 'semifinal') return 'Semifinal';
  if (m.stage === 'final') return 'Final';
  return `Round ${m.round}`;
}

/** Everyone plays everyone once, spread so that nobody has to play two matches in a row where possible. */
export function roundRobinPairs<T>(players: T[]): [T, T][] {
  const list: (T | null)[] = players.length % 2 ? [...players, null] : [...players];
  const pairs: [T, T][] = [];
  for (let round = 0; round < list.length - 1; round++) {
    for (let i = 0; i < list.length / 2; i++) {
      const a = list[i];
      const b = list[list.length - 1 - i];
      if (a !== null && b !== null) pairs.push([a, b]);
    }
    list.splice(1, 0, list.pop() as T | null);
  }
  return pairs;
}

/** The server stands in the right court on an even score and in the left court on an odd one. */
export function serviceCourt(m: Pick<SmashoffMatch, 'server' | 'points'>): 'right' | 'left' | null {
  if (!m.server) return null;
  return (m.points?.[m.server - 1] ?? 0) % 2 === 0 ? 'right' : 'left';
}

/** Players change ends after every game, and in the last possible game when the first one reaches halfway (11). */
export function changeEndsNow(m: SmashoffMatch, settings: Pick<SmashoffSettings, 'best_of' | 'game_points'>): boolean {
  if (m.status !== 'live') return false;
  const [a, b] = m.points || [0, 0];
  if (a + b === 0) return m.games.length > 0;
  const half = Math.ceil(settings.game_points / 2);
  return (
    m.games.length === settings.best_of - 1 &&
    Math.max(a, b) === half &&
    Math.min(a, b) < half &&
    (m.server === 1 ? a : b) === half
  );
}

export function smashoffMinutes(m: SmashoffMatch, now = Date.now()): number | null {
  if (!m.started_at) return null;
  const end = m.finished_at ? new Date(m.finished_at).getTime() : now;
  return Math.max(0, Math.floor((end - new Date(m.started_at).getTime()) / 60000));
}

/** Puts matches into time slots: at most `courts` at once, and never the same player twice in one slot. */
export function matchSlots<T>(pairs: [T, T][], courts: number): [T, T][][] {
  const left = [...pairs];
  const slots: [T, T][][] = [];
  while (left.length > 0) {
    const slot: [T, T][] = [];
    const busy = new Set<T>();
    for (let i = 0; i < left.length && slot.length < Math.max(1, courts); ) {
      const [a, b] = left[i];
      if (busy.has(a) || busy.has(b)) {
        i += 1;
        continue;
      }
      busy.add(a);
      busy.add(b);
      slot.push(left[i]);
      left.splice(i, 1);
    }
    slots.push(slot);
  }
  return slots;
}

/** Puts the player who gets the free pass (bye) last, choosing one who has not had a bye yet when possible. */
export function withByeLast(ids: string[], hadBye: Set<string>): string[] {
  if (ids.length % 2 === 0) return ids;
  let pick = ids.length - 1;
  while (pick > 0 && hadBye.has(ids[pick])) pick -= 1;
  if (hadBye.has(ids[pick])) pick = ids.length - 1;
  return [...ids.slice(0, pick), ...ids.slice(pick + 1), ids[pick]];
}
