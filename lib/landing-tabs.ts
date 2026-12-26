/** The tabs of the public website. Each one is a page of its own, with its own place on the pH scale. */
export const TABS = [
  { id: 'home', href: '/', text: 'Home', ph: 1 },
  { id: 'events', href: '/events', text: 'Events', ph: 3 },
  { id: 'photos', href: '/photos', text: 'Photos', ph: 5 },
  { id: 'people', href: '/people', text: 'People', ph: 7 },
  { id: 'about', href: '/about', text: 'About', ph: 8 },
  { id: 'games', href: '/play', text: 'Games', ph: 10 },
  { id: 'gate', href: '/gate', text: 'GATE practice', ph: 12 },
  { id: 'join', href: '/join', text: 'Join us', ph: 14 },
] as const;

export type TabId = (typeof TABS)[number]['id'];

/** These were parts of one long home page. Old links to a part ("/#photos", "/#event-…") open its tab. */
export function tabForOldLink(hash: string): string | null {
  if (/^#event-[\w-]+$/.test(hash)) return `/events${hash}`;
  return TABS.find((tab) => tab.id !== 'home' && `#${tab.id}` === hash)?.href ?? null;
}
