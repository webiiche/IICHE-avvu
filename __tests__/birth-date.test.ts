import { describe, expect, it } from 'vitest';
import { birthDateError, latestBirthDate } from '@/lib/birth-date';

describe('date of birth', () => {
  const now = new Date('2026-12-24T06:00:00Z');

  it('accepts real past dates, today, and blank', () => {
    expect(birthDateError('', now)).toBeNull();
    expect(birthDateError('2005-08-15', now)).toBeNull();
    expect(birthDateError('2004-02-29', now)).toBeNull();
    expect(birthDateError('2026-12-24', now)).toBeNull();
  });

  it('rejects impossible, future, and mistyped dates', () => {
    expect(birthDateError('2005-02-29', now)).toBeTruthy();
    expect(birthDateError('2026-12-25', now)).toBeTruthy();
    expect(birthDateError('0205-08-15', now)).toBeTruthy();
    expect(birthDateError('15/08/2005', now)).toBeTruthy();
  });

  it('uses the Indian calendar day', () => {
    expect(latestBirthDate(new Date('2026-12-24T19:00:00Z'))).toBe('2026-12-25');
  });
});
