export function getKickoffSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_KICKOFF_SITE_URL || 'https://kickoff.iicheavvu.in').replace(/\/$/, '');
}

export interface KickoffPlayer {
  id: string;
  team_id?: string;
  name: string;
  jersey_number: number | null;
  role_type?: 'starter' | 'sub' | string;
  roll_number?: string | null;
}

export interface KickoffTeam {
  id: string;
  name: string;
  captain_name?: string | null;
  captain_email?: string | null;
  captain_roll?: string | null;
  group_name?: string | null;
  approved: boolean;
  form_response_id?: string | null;
  payment_screenshot_url?: string | null;
  kickoff_players?: KickoffPlayer[];
  players?: KickoffPlayer[];
}

export interface KickoffGoal {
  id: string;
  match_id?: string;
  team_id: string;
  player_id: string | null;
  player_name?: string | null;
  minute: number | null;
}

export interface KickoffLineupEntry {
  id: string;
  match_id?: string;
  team_id: string;
  player_id: string;
  player_name?: string;
  jersey_number?: number | null;
  lineup_role: 'starter' | 'sub_unused' | 'sub_used';
  replaced_player_id?: string | null;
  replaced_player_name?: string | null;
  sub_minute?: number | null;
}

export type KickoffTimerPhase =
  | 'pre_match'
  | 'first_half'
  | 'halftime_break'
  | 'second_half'
  | 'full_time'
  | 'penalties'
  | 'completed';

export interface KickoffPenaltyKick {
  id: string;
  team_id: string;
  scored: boolean;
  player_name?: string | null;
  at?: string;
}

export const TIMER_PHASE_LABELS: Record<KickoffTimerPhase, string> = {
  pre_match: 'Pre-Match',
  first_half: '1st Half',
  halftime_break: 'Halftime Break',
  second_half: '2nd Half',
  full_time: 'Full Time',
  penalties: 'Penalty Shootout',
  completed: 'Completed',
};

export function computeMatchElapsedSeconds(
  match: {
    timer_status?: string | null;
    timer_started_at?: string | null;
    timer_accumulated_seconds?: number | null;
  },
  nowMs = Date.now(),
): number {
  const base = Number(match.timer_accumulated_seconds || 0);
  if (match.timer_status === 'running' && match.timer_started_at) {
    const startedMs = new Date(match.timer_started_at).getTime();
    if (Number.isFinite(startedMs)) {
      return base + Math.max(0, Math.floor((nowMs - startedMs) / 1000));
    }
  }
  return base;
}

export function formatClockSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface KickoffMatch {
  id: string;
  team1_id: string;
  team2_id: string;
  team1?: { name: string } | null;
  team2?: { name: string } | null;
  team1_name?: string | null;
  team2_name?: string | null;
  team1_score: number;
  team2_score: number;
  match_date: string;
  round: string;
  group_name?: string | null;
  venue?: string | null;
  status?: 'scheduled' | 'live' | 'completed' | string;
  completed: boolean;
  winner_team_id?: string | null;
  notes?: string | null;
  toss_winner_team_id?: string | null;
  toss_at?: string | null;
  squad_confirmed_at?: string | null;
  timer_phase?: KickoffTimerPhase | string | null;
  timer_status?: 'stopped' | 'running' | 'paused' | string | null;
  timer_started_at?: string | null;
  timer_accumulated_seconds?: number | null;
  timer_phase_duration_seconds?: number | null;
  penalty_team1_score?: number | null;
  penalty_team2_score?: number | null;
  penalty_kicks?: KickoffPenaltyKick[];
  goals?: KickoffGoal[];
  lineups?: KickoffLineupEntry[];
}

export interface ShootoutState {
  score1: number;
  score2: number;
  /** Set once the other team can no longer catch up. */
  winnerTeamId: string | null;
  /** The regular kicks are used up and level: one kick each until one scores and the other misses. */
  suddenDeath: boolean;
  /** False when this team has to wait for the other team's kick, or the shootout is over. */
  canKick1: boolean;
  canKick2: boolean;
}

/** Same rules as kickoff_shootout_winner() in portal migration 351. */
export function shootoutState(
  kicks: Array<{ team_id: string; scored: boolean }> | null | undefined,
  team1Id: string,
  team2Id: string,
  penaltiesPerTeam?: number | null,
): ShootoutState {
  const per = Math.max(1, Number(penaltiesPerTeam) || 5);
  const k1 = (kicks || []).filter((k) => k.team_id === team1Id);
  const k2 = (kicks || []).filter((k) => k.team_id === team2Id);
  const score1 = k1.filter((k) => k.scored).length;
  const score2 = k2.filter((k) => k.scored).length;
  const limit = Math.max(per, k1.length, k2.length);
  const winnerTeamId =
    score1 > score2 + (limit - k2.length) ? team1Id : score2 > score1 + (limit - k1.length) ? team2Id : null;
  return {
    score1,
    score2,
    winnerTeamId,
    suddenDeath: limit > per || (k1.length === per && k2.length === per && score1 === score2),
    canKick1: !winnerTeamId && (k1.length < per || k1.length <= k2.length),
    canKick2: !winnerTeamId && (k2.length < per || k2.length <= k1.length),
  };
}

/** Every match has a winner: the higher score, or the shootout when the score is level. */
export function matchWinnerId(
  m: Pick<KickoffMatch, 'team1_id' | 'team2_id' | 'team1_score' | 'team2_score' | 'winner_team_id' | 'penalty_kicks'>,
  penaltiesPerTeam?: number | null,
): string | null {
  const s1 = Number(m.team1_score) || 0;
  const s2 = Number(m.team2_score) || 0;
  if (s1 !== s2) return s1 > s2 ? m.team1_id : m.team2_id;
  return shootoutState(m.penalty_kicks, m.team1_id, m.team2_id, penaltiesPerTeam).winnerTeamId || m.winner_team_id || null;
}

export interface KickoffStandingRow {
  teamId: string;
  teamName: string;
  groupName: string;
  played: number;
  won: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
}

export function computeKickoffStandings(
  teams: Array<{ id: string; name: string; approved?: boolean; group_name?: string | null }>,
  matches: KickoffMatch[],
  scoring: { pointsWin?: number | null; pointsLoss?: number | null; penaltiesPerTeam?: number | null } = {},
): KickoffStandingRow[] {
  const ptsWin = Number.isFinite(Number(scoring.pointsWin)) ? Number(scoring.pointsWin) : 3;
  const ptsLoss = Number.isFinite(Number(scoring.pointsLoss)) ? Number(scoring.pointsLoss) : 0;

  const map = new Map<string, KickoffStandingRow>();
  for (const t of teams) {
    if (t.approved === false) continue;
    map.set(t.id, {
      teamId: t.id,
      teamName: t.name,
      groupName: t.group_name || 'Group A',
      played: 0,
      won: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
    });
  }

  for (const m of matches) {
    if (!m.completed && m.status !== 'completed') continue;
    if (m.round && m.round !== 'group') continue;
    const t1 = map.get(m.team1_id);
    const t2 = map.get(m.team2_id);
    if (!t1 || !t2) continue;
    // A level match counts only once penalties have settled it.
    const winnerId = matchWinnerId(m, scoring.penaltiesPerTeam);
    if (!winnerId) continue;

    const s1 = Number(m.team1_score) || 0;
    const s2 = Number(m.team2_score) || 0;

    t1.played += 1;
    t2.played += 1;
    t1.gf += s1;
    t1.ga += s2;
    t2.gf += s2;
    t2.ga += s1;

    if (winnerId === m.team1_id) {
      t1.won += 1;
      t1.points += ptsWin;
      t2.lost += 1;
      t2.points += ptsLoss;
    } else {
      t2.won += 1;
      t2.points += ptsWin;
      t1.lost += 1;
      t1.points += ptsLoss;
    }
  }

  const rows = [...map.values()].map((r) => ({ ...r, gd: r.gf - r.ga }));
  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.teamName.localeCompare(b.teamName);
  });
  return rows;
}

export interface ParsedFormTeam {
  teamName: string;
  captainName: string;
  captainEmail: string;
  captainRoll: string;
  players: Array<{ name: string; role_type: 'starter' | 'sub' }>;
}

/**
 * Extracts team name, captain info, and up to 10 players (7 starters + 3 subs)
 * from a Portal Form `responses` JSON object regardless of exact field labels.
 */
export function parseKickoffTeamFromFormResponse(
  responses: Record<string, unknown> | null | undefined,
  fields: Array<{ id: string; label?: string; field_type?: string }> = [],
): ParsedFormTeam {
  const raw = responses && typeof responses === 'object' ? responses : {};
  const byLabel = new Map<string, string>();

  for (const [k, v] of Object.entries(raw)) {
    if (k.startsWith('__')) continue;
    const fieldMeta = fields.find((f) => f.id === k);
    const label = (fieldMeta?.label || k).trim();
    const val = Array.isArray(v) ? v.map((x) => String(x || '').trim()).filter(Boolean).join('\n') : String(v ?? '').trim();
    if (val) byLabel.set(label.toLowerCase(), val);
  }

  const pick = (patterns: RegExp[]): string => {
    for (const [label, val] of byLabel.entries()) {
      if (patterns.some((p) => p.test(label))) return val;
    }
    return '';
  };

  const captainName = pick([/captain/, /^name$/, /full\s*name/, /your\s*name/, /leader/]);
  const captainEmail = pick([/email/, /mail/]);
  const captainRoll = pick([/roll/, /reg/]);
  const teamName =
    pick([/team\s*name/, /squad\s*name/, /^team$/]) ||
    (captainName ? `${captainName}'s Team` : 'Registered Team');

  const collectedPlayers: string[] = [];

  // 1. Check multi-line / comma-separated roster fields
  for (const [label, val] of byLabel.entries()) {
    if (/players?|roster|squad|members?|team\s*mates?|subs?|substitutes?/i.test(label) && !/team\s*name/i.test(label)) {
      const split = val
        .split(/[\n,;]+/)
        .map((s) => s.replace(/^\d+[.)]\s*/, '').trim())
        .filter(Boolean);
      for (const p of split) {
        if (!collectedPlayers.some((x) => x.toLowerCase() === p.toLowerCase())) {
          collectedPlayers.push(p);
        }
      }
    }
  }

  // 2. Also check numbered player fields (Player 1, Player 2, ...)
  for (let i = 1; i <= 10; i++) {
    const val = pick([new RegExp(`player\\s*${i}\\b`), new RegExp(`member\\s*${i}\\b`), new RegExp(`sub\\s*${i}\\b`)]);
    if (val && !collectedPlayers.some((x) => x.toLowerCase() === val.toLowerCase())) {
      collectedPlayers.push(val);
    }
  }

  // 3. Fallback: if individual registration (just captain/participant name), include them
  if (collectedPlayers.length === 0 && captainName) {
    collectedPlayers.push(captainName);
  }

  const players = collectedPlayers.slice(0, 10).map((name, idx) => ({
    name,
    role_type: (idx < 7 ? 'starter' : 'sub') as 'starter' | 'sub',
  }));

  return {
    teamName,
    captainName,
    captainEmail,
    captainRoll,
    players,
  };
}
