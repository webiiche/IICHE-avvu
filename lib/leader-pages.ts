/** Pages the menu shows only to office bearers, HOD, faculty and admins (see isPortalLeader). */
export const LEADER_ONLY_NOTE = 'That page is for office bearers, HOD, faculty and admins only.';

const PAGE = String.raw`\/dashboard\/(?:admin\/)?(?:hiring|election)(?![\w-])`;
const LINK = String.raw`(?:https?:\/\/[^\s()\[\]]*?)?${PAGE}(?:[\/?#][^\s()\[\]]*)?`;

export function isLeaderOnlyPath(path?: string | null): boolean {
  return new RegExp(`^${PAGE}`).test(String(path || ''));
}

/** Keeps the assistant from opening or linking leader-only pages for other members. */
export function hideLeaderPages<T extends { reply: string; navigate?: string }>(answer: T, isLeader: boolean): T {
  if (isLeader) return answer;
  const blocked = isLeaderOnlyPath(answer.navigate);
  let reply = answer.reply
    .replace(new RegExp(String.raw`(^|\n)[ \t]*Opening [^\n]*?${LINK}\.?`, 'g'), '$1')
    .replace(new RegExp(String.raw`\[([^\]\n]+)\]\(${LINK}\)`, 'g'), '$1')
    .replace(new RegExp(String.raw`[ \t]*(?:\(${LINK}\)|${LINK})`, 'g'), '')
    .trim();
  if ((blocked || !reply) && !reply.includes(LEADER_ONLY_NOTE)) {
    reply = [LEADER_ONLY_NOTE, reply].filter(Boolean).join('\n\n');
  }
  return { ...answer, reply, navigate: blocked ? undefined : answer.navigate };
}
