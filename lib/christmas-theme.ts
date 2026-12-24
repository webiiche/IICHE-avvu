/**
 * Christmas theme window (additive, seasonal).
 *
 * Active from 1 Dec 2026 00:00 IST until 25 Dec 2026 23:59:59 IST, then the
 * portal automatically returns to its original theme (including the light
 * theme option). IST is used because the chapter is in India; the cutoff is
 * therefore 25 Dec 18:29:59 UTC. This is a one-time 2026 window: after the
 * cutoff the checks below never activate again unless the dates are edited.
 */
export const CHRISTMAS_THEME_YEAR = 2026;
export const CHRISTMAS_THEME_START_DAY = 1;
export const CHRISTMAS_THEME_END_DAY = 25;

export function getISTDateParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  const byType: Record<string, number> = {};
  for (const part of parts) {
    if (part.type === 'year' || part.type === 'month' || part.type === 'day') {
      byType[part.type] = Number(part.value);
    }
  }
  return { year: byType.year, month: byType.month, day: byType.day };
}

export function isChristmasThemeActive(date: Date = new Date()): boolean {
  const { year, month, day } = getISTDateParts(date);
  return (
    year === CHRISTMAS_THEME_YEAR &&
    month === 12 &&
    day >= CHRISTMAS_THEME_START_DAY &&
    day <= CHRISTMAS_THEME_END_DAY
  );
}

/** 25 December 2026 only, from midnight to midnight IST. */
export function isChristmasDay(date: Date = new Date()): boolean {
  return isChristmasThemeActive(date) && getISTDateParts(date).day === 25;
}
