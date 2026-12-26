import { describe, expect, it } from 'vitest';
import { formatCountdown, newYearMoment } from '@/lib/new-year-theme';

describe('new year countdown (IST)', () => {
  it.each([
    ['2026-12-30T18:29:59Z', 'before', 0], // 30 Dec 23:59:59 IST
    ['2026-12-30T18:30:00Z', 'countdown', 86400], // 31 Dec 00:00 IST
    ['2026-12-31T18:29:50Z', 'countdown', 10],
    ['2026-12-31T18:29:59.999Z', 'countdown', 1],
    ['2026-12-31T18:30:00Z', 'new-year-day', 0], // 1 Jan 00:00 IST
    ['2027-01-01T18:29:59Z', 'new-year-day', 0],
    ['2027-01-01T18:30:00Z', 'over', 0],
  ])('%s -> %s', (time, phase, secondsLeft) => {
    expect(newYearMoment(Date.parse(time))).toEqual({ phase, secondsLeft });
  });

  it('writes the time left', () => {
    expect(formatCountdown(86400)).toBe('24:00:00');
    expect(formatCountdown(3725)).toBe('01:02:05');
    expect(formatCountdown(11)).toBe('00:00:11');
  });
});
