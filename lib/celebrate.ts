export const CELEBRATE_EVENT = 'portal-celebrate';

/** Confetti for a small success (components/dashboard/Celebrations.tsx). It carries on if the page changes. */
export function celebrate(): void {
  window.dispatchEvent(new Event(CELEBRATE_EVENT));
}
