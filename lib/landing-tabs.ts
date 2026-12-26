/** The tabs of the public website. Each one is a page of its own. */
export const TABS = [
  { id: 'home', href: '/', text: 'Home' },
  { id: 'games', href: '/play', text: 'Games' },
  { id: 'gate', href: '/gate', text: 'GATE practice' },
  { id: 'news', href: '/news', text: 'News' },
  { id: 'events', href: '/events', text: 'Events' },
  { id: 'photos', href: '/photos', text: 'Photos' },
  { id: 'people', href: '/people', text: 'People' },
  { id: 'about', href: '/about', text: 'About' },
  { id: 'join', href: '/join', text: 'Join us' },
] as const;

export type TabId = (typeof TABS)[number]['id'];

/** These were parts of one long home page. Old links to a part ("/#photos", "/#event-…") open its tab. */
export function tabForOldLink(hash: string): string | null {
  if (/^#event-[\w-]+$/.test(hash)) return `/events${hash}`;
  return TABS.find((tab) => tab.id !== 'home' && `#${tab.id}` === hash)?.href ?? null;
}
