import { describe, it, expect } from 'vitest';
import { isChristmasDay, isChristmasThemeActive, getISTDateParts } from '@/lib/christmas-theme';

// IST is UTC+5:30, so 25 Dec 23:59 IST = 25 Dec 18:29 UTC.
describe('christmas theme window (IST)', () => {
  it('is inactive before 1 Dec 2026', () => {
    expect(isChristmasThemeActive(new Date('2026-11-30T18:29:00Z'))).toBe(false); // 30 Nov 23:59 IST
  });

  it('activates on 1 Dec 2026 00:00 IST', () => {
    expect(isChristmasThemeActive(new Date('2026-11-30T18:30:00Z'))).toBe(true);
  });

  it('is active on 24 Dec 2026', () => {
    expect(isChristmasThemeActive(new Date('2026-12-24T10:00:00Z'))).toBe(true);
  });

  it('is still active on 25 Dec 2026 at 23:59 IST', () => {
    expect(isChristmasThemeActive(new Date('2026-12-25T18:29:00Z'))).toBe(true);
  });

  it('turns off at 26 Dec 2026 00:00 IST', () => {
    expect(isChristmasThemeActive(new Date('2026-12-25T18:30:00Z'))).toBe(false);
  });

  it('does not reactivate in later years', () => {
    expect(isChristmasThemeActive(new Date('2027-12-24T10:00:00Z'))).toBe(false);
  });

  it('reports IST parts across the UTC date boundary', () => {
    expect(getISTDateParts(new Date('2026-12-25T18:30:00Z'))).toEqual({
      year: 2026,
      month: 12,
      day: 26,
    });
  });
});

describe('christmas day wish (IST)', () => {
  it.each([
    ['2026-12-24T18:29:59Z', false], // 24 Dec 23:59 IST
    ['2026-12-24T18:30:00Z', true], // 25 Dec 00:00 IST
    ['2026-12-25T18:29:59Z', true], // 25 Dec 23:59 IST
    ['2026-12-25T18:30:00Z', false], // 26 Dec 00:00 IST
    ['2027-12-25T06:00:00Z', false],
  ])('%s -> %s', (time, expected) => {
    expect(isChristmasDay(new Date(time))).toBe(expected);
  });
});
