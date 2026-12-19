/** Smash Off: women's singles badminton. Shared types + scoring helpers. */

export type SmashoffPlayerStatus = 'pending' | 'approved' | 'rejected';

export type SmashoffPlayer = {
  id: string;
  name: string;
  phone: string | null;
  committee_id?: string | null;
  status: SmashoffPlayerStatus;
  created_at?: string;
};

export type SmashoffMatchStatus = 'scheduled' | 'live' | 'completed';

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
  created_at?: string;
  updated_at?: string;
};

export const SMASHOFF_GAME_POINTS = 21;
export const SMASHOFF_MAX_POINTS = 30;

/** Badminton game: first to 21 with a 2-point lead, hard cap at 30. */
export function isValidSmashoffGame(a: number, b: number): boolean {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
  if (a < 0 || b < 0 || a > SMASHOFF_MAX_POINTS || b > SMASHOFF_MAX_POINTS) return false;
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  if (hi < SMASHOFF_GAME_POINTS) return false;
  if (hi === SMASHOFF_MAX_POINTS) return true;
  return hi - lo >= 2;
}

/** Which side (1 or 2) won this game, or null if the score is not a finished game. */
export function gameWonBy(a: number, b: number): 1 | 2 | null {
  if (!isValidSmashoffGame(a, b)) return null;
  return a > b ? 1 : 2;
}

/** Best of 3: winner is the first side to take 2 games. */
export function matchWinnerGames(games: [number, number][]): {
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
  const winner = games1 >= 2 && games1 > games2 ? 1 : games2 >= 2 && games2 > games1 ? 2 : null;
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
  points: number;
};

/** Round-robin style table: 2 points per match win, game difference as tiebreak. */
export function computeSmashoffStandings(
  players: SmashoffPlayer[],
  matches: SmashoffMatch[],
): SmashoffStanding[] {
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
      points: 0,
    });
  }
  for (const m of matches) {
    if (m.status !== 'completed' || !m.winner_id) continue;
    // A bye (no games played) advances a player but is not a played match.
    if (!m.games || m.games.length === 0) continue;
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
    if (m.winner_id === s1.playerId) {
      s1.won += 1;
      s2.lost += 1;
      s1.points += 2;
    } else {
      s2.won += 1;
      s1.lost += 1;
      s2.points += 2;
    }
  }
  return [...table.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.gamesFor - b.gamesAgainst - (a.gamesFor - a.gamesAgainst) ||
      b.gamesFor - a.gamesFor ||
      a.name.localeCompare(b.name),
  );
}

/** Human-readable games summary, e.g. "21-15, 18-21, 21-10". */
export function formatSmashoffGames(games: [number, number][] | null | undefined): string {
  if (!games || games.length === 0) return '—';
  return games.map(([a, b]) => `${a}-${b}`).join(', ');
}
