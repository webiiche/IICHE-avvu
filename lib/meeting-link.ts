/** Where an online meeting takes place, worked out from its link: a portal room or an outside service. */

export type LinkPlatform = 'internal_portal' | 'google_meet' | 'microsoft_teams' | 'zoom' | 'other';

const isHost = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

function outsidePlatform(host: string): LinkPlatform | null {
  if (host === 'meet.google.com') return 'google_meet';
  if (isHost(host, 'teams.microsoft.com') || isHost(host, 'teams.live.com')) return 'microsoft_teams';
  if (isHost(host, 'zoom.us') || isHost(host, 'zoom.com')) return 'zoom';
  return null;
}

/** The room of a portal meeting link, or null for any other link. Teams links can contain /meet/ too. */
export function portalRoomIdOf(link: string | null | undefined): string | null {
  if (!link) return null;
  try {
    const url = new URL(link, 'https://portal.invalid');
    if (outsidePlatform(url.hostname)) return null;
    return url.pathname.match(/^\/meet\/([A-Za-z0-9_-]+)\/?$/)?.[1] ?? null;
  } catch {
    return null;
  }
}

export function linkPlatform(link: string | null | undefined): LinkPlatform {
  if (portalRoomIdOf(link)) return 'internal_portal';
  try {
    return outsidePlatform(new URL(link ?? '').hostname) ?? 'other';
  } catch {
    return 'other';
  }
}

/**
 * The link inside what someone pasted: a link, a link without https://, or a whole invitation text.
 * Only https links are accepted, so a saved link can never run code in the page of the person who opens it.
 */
export function readPastedLink(text: unknown): { link: string } | { error: string } {
  const pasted = typeof text === 'string' ? text.trim() : '';
  if (!pasted) return { error: 'Paste the meeting link' };
  const full = pasted.match(/https:\/\/[^\s<>"']+/i)?.[0];
  const bare = /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(pasted) ? `https://${pasted}` : undefined;
  const found = (full ?? bare)?.replace(/[).,;]+$/, '');
  try {
    const url = new URL(found ?? '');
    if (url.protocol !== 'https:' || !url.hostname.includes('.') || url.username || url.password) throw new Error();
    if (url.href.length > 1000) return { error: 'This link is too long' };
    if (portalRoomIdOf(url.href)) return { error: 'This is a portal room link. Choose Portal room instead.' };
    return { link: url.href };
  } catch {
    return { error: 'This is not a valid link. It should look like https://meet.google.com/abc-defg-hij' };
  }
}
