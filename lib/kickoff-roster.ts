/**
 * Reads a team out of Kick Off registration answers. The same file is in the portal and the Kick Off site,
 * and follows the same rules as kickoff_squad() in portal migration 353.
 */
const VICE = /vice[\s-]*captain|\bvc\b/i;
const CONTACT = /mail|phone|mob|contact|whats|password|payment/i;
const SUBSTITUTE = /\bsubs?\b|substitut/i;
const PLAYER = /player|roster|squad|member|team\s*-?mate/i;
const TEAM_NAME = /(team|squad)\s*name/i;
/** "Player - 3" asks for one person; "Players" asks for a list. */
const ONE_PERSON = /(player|mate|member|sub|substitute)[^\p{L}\p{N}]*\d/iu;
/** College roll numbers such as CB.EN.U4CHE24001. */
const ROLL = /\b[a-z]{2}[.\s_-]*[a-z]{2}[.\s_-]*[a-z]\d[.\s_-]*[a-z]{2,4}[.\s_-]*\d{4,6}\b/i;

const plainText = (s?: string | null) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Same person, ignoring capitals, spaces and punctuation. */
export function sameName(a?: string | null, b?: string | null): boolean {
  return !!plainText(a) && plainText(a) === plainText(b);
}

/** 'C' or 'VC' badge for a player of this team. */
export function captainBadge(
  team: { captain_name?: string | null; vice_captain_name?: string | null },
  playerName: string,
): 'C' | 'VC' | null {
  if (sameName(team.captain_name, playerName)) return 'C';
  return sameName(team.vice_captain_name, playerName) ? 'VC' : null;
}

/** "Asha R CB.EN.U4CHE24001" becomes the name and the roll number. */
export function splitNameRoll(answer: string): { name: string; roll: string } {
  const roll = (answer.match(ROLL) || answer.match(/\S*\d{3,}\S*/))?.[0] || '';
  const name = (roll ? answer.replace(roll, ' ') : answer)
    .replace(/\b(roll|reg(ister|istration)?)\.?\s*(no|number)\b\.?/gi, ' ')
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/^[^\p{L}]+|[\s,;:|/(\[–-]+$/gu, '')
    .replace(/\s+/g, ' ');
  return {
    name: /^(no|none|nil|na|n\/a|yes)$/i.test(name) ? '' : name,
    roll: roll.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toUpperCase(),
  };
}

export interface RosterPlayer {
  name: string;
  roll_number: string | null;
  role_type: 'starter' | 'sub';
}

export interface ParsedRoster {
  teamName: string;
  captainName: string;
  captainRoll: string;
  captainEmail: string;
  viceCaptainName: string;
  players: RosterPlayer[];
}

/** `answers` maps each question to its answer. */
export function parseRoster(answers: Map<string, string>): ParsedRoster {
  const entries = [...answers.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const pick = (...patterns: RegExp[]) => {
    for (const p of patterns) {
      const hit = entries.find(([label]) => !VICE.test(label) && p.test(label.trim()));
      if (hit) return hit[1];
    }
    return '';
  };

  const captainAnswer = pick(/captain.*name/i, /captain/i, /^name$/i, /full\s*name/i, /your\s*name/i, /leader/i);
  const captain = splitNameRoll(captainAnswer);
  if (!captain.roll) captain.roll = splitNameRoll(pick(/captain.*(roll|reg)/i, /^(roll|reg)/i)).roll;

  let viceAnswer =
    entries
      .filter(([label]) => VICE.test(label) && !CONTACT.test(label) && (/name/i.test(label) || !/roll|reg/i.test(label)))
      .sort(([a], [b]) => Number(/name/i.test(b)) - Number(/name/i.test(a)))[0]?.[1] || '';
  // The answer may point to another question, such as "Player 3".
  const pointer = plainText(viceAnswer);
  const pointed = pointer && entries.find(([label]) => !VICE.test(label) && `${plainText(label)} `.startsWith(`${pointer} `));
  if (pointed) viceAnswer = pointed[1];
  const vice = splitNameRoll(viceAnswer);

  const listed = entries
    .filter(
      ([label]) =>
        (PLAYER.test(label) || SUBSTITUTE.test(label)) &&
        !TEAM_NAME.test(label) && !VICE.test(label) && !/captain/i.test(label) && !CONTACT.test(label),
    )
    .map(([label, value]) => ({ label, value, sub: SUBSTITUTE.test(label), n: Number(label.match(/\d+/)?.[0] || 0) }))
    .sort((a, b) => Number(a.sub) - Number(b.sub) || a.n - b.n)
    .flatMap(({ label, value, sub }) =>
      (ONE_PERSON.test(label) ? [value] : value.split(/[\n,;]+/)).map((part) => ({ ...splitNameRoll(part), sub })),
    );

  const players: RosterPlayer[] = [];
  for (const p of [{ ...captain, sub: false }, { ...vice, sub: false }, ...listed]) {
    if (!p.name || players.length >= 10) continue;
    if (players.some((x) => sameName(x.name, p.name) && (!x.roll_number || !p.roll || x.roll_number === p.roll))) continue;
    const full = players.filter((x) => x.role_type === 'starter').length >= 7;
    players.push({ name: p.name, roll_number: p.roll || null, role_type: p.sub || full ? 'sub' : 'starter' });
  }

  return {
    teamName: pick(/team\s*name/i, /squad\s*name/i, /^team$/i) || (captain.name ? `${captain.name}'s Team` : ''),
    captainName: captain.name,
    captainRoll: captain.roll,
    captainEmail: pick(/e-?mail/i, /mail/i),
    viceCaptainName: vice.name,
    players,
  };
}
