/** The tabs of the public website. Each one is a page of its own. */
export const TABS = [
  { id: 'home', href: '/', text: 'Home' },
  { id: 'games', href: '/play', text: 'Games' },
  { id: 'gate', href: '/gate', text: 'GATE practice' },
  { id: 'news', href: '/news', text: 'News' },
  { id: 'events', href: '/events', text: 'Events' },
  { id: 'photos', href: '/photos', text: 'Photos' },
  { id: 'team', href: '/team', text: 'Team' },
  { id: 'about', href: '/about', text: 'About' },
  { id: 'join', href: '/join', text: 'Join us' },
] as const;

export type TabId = (typeof TABS)[number]['id'];

/** The Team tab with this wing open. Used by the portal and by old links to a wing. */
export function wingLink(wingId: string): string {
  return `/team#wing-${wingId}`;
}

/** These were parts of one long home page. Old links to a part ("/#photos", "/#event-…") open its tab. */
export function tabForOldLink(hash: string): string | null {
  if (/^#event-[\w-]+$/.test(hash)) return `/events${hash}`;
  if (hash === '#people') return '/team'; // its name before
  return TABS.find((tab) => tab.id !== 'home' && `#${tab.id}` === hash)?.href ?? null;
}
