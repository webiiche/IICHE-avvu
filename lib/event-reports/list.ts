export const REPORTS = [
  { id: 'kickoff', sport: 'Kick Off', full: false },
  { id: 'kickoff-full', sport: 'Kick Off', full: true },
  { id: 'smashoff', sport: 'Smash Off', full: false },
  { id: 'smashoff-full', sport: 'Smash Off', full: true },
] as const;
export type Report = (typeof REPORTS)[number];

export const reportLabel = (r: Report) => `${r.sport}: ${r.full ? 'with matches and results' : 'without matches'}`;
export const reportUrl = (r: Report) => `/dashboard/documents/sports-report?report=${r.id}`;
/** The portal event both sports belong to, "KICK OFF '26". */
export const isSportsEvent = (title: string | null | undefined) => /kick[\s-]*off\D*(20)?26\b/i.test(title ?? '');
