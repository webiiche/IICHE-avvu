/**
 * New Year theme: 26 Dec 2026 00:00 IST to 7 Jan 2027 23:59:59 IST, right after the Christmas theme.
 * The dates are used by lib/portal-theme-script.ts. One time only, like Christmas.
 */
export const NEW_YEAR_START = '2026-12-26';
export const NEW_YEAR_END = '2027-01-07';

/** A live meeting needs the whole device, so no snow at all. */
export function hasSnow(path: string): boolean {
  return !/^\/meet(\/|$)/.test(path);
}

/** No snow lying where people type at the bottom of the screen (also the keys of the games). */
export function hasSnowPile(path: string): boolean {
  return hasSnow(path) && !/^\/(chat|play|gate|dashboard\/(chat|messages|ai|games))(\/|$)/.test(path);
}

const MIDNIGHT = Date.parse('2027-01-01T00:00:00+05:30');
const DAY_MS = 24 * 60 * 60 * 1000;

export type NewYearMoment = { phase: 'before' | 'countdown' | 'new-year-day' | 'over'; secondsLeft: number };

/** The countdown runs all of 31 December, the wish all of 1 January (IST). */
export function newYearMoment(now: number = Date.now()): NewYearMoment {
  const left = MIDNIGHT - now;
  if (left > DAY_MS) return { phase: 'before', secondsLeft: 0 };
  if (left > 0) return { phase: 'countdown', secondsLeft: Math.ceil(left / 1000) };
  return { phase: left > -DAY_MS ? 'new-year-day' : 'over', secondsLeft: 0 };
}

/** 3725 -> "01:02:05" */
export function formatCountdown(seconds: number): string {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

const TYPING =
  'textarea, select, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])';

export function isTyping(): boolean {
  return document.activeElement?.matches(TYPING) ?? false;
}
