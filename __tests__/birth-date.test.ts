import { describe, expect, it } from 'vitest';
import { birthDateError, birthDatesForToday, latestBirthDate, loadBirthdaysToday } from '@/lib/birth-date';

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

describe('birthdays today', () => {
  it('follows the Indian calendar day', () => {
    const dates = birthDatesForToday(new Date('2026-12-24T19:00:00Z'));
    expect(dates).toContain('2005-12-25');
    expect(dates).not.toContain('2005-12-24');
    expect(dates).not.toContain('2026-12-25');
  });

  it('wishes 29 February birthdays on 28 February only when there is no 29th', () => {
    const common = birthDatesForToday(new Date('2027-02-28T06:00:00Z'));
    expect(common).toContain('2004-02-29');
    expect(common).toContain('2005-02-28');
    expect(common).not.toContain('2005-02-29');
    expect(birthDatesForToday(new Date('2028-02-28T06:00:00Z'))).not.toContain('2004-02-29');
    expect(birthDatesForToday(new Date('2028-02-29T06:00:00Z'))).toContain('2004-02-29');
  });

  const client = (result: unknown) =>
    ({ from: () => ({ select: () => ({ in: async () => result }) }) }) as unknown as Parameters<typeof loadBirthdaysToday>[0];

  it('lists approved members only', async () => {
    const data = [
      { user_id: '1', member: { name: 'Ravi', approved: true, role: 'student' } },
      { user_id: '2', member: { name: 'Former', approved: false, role: 'student' } },
      { user_id: '3', member: { name: 'Asha', approved: true, role: 'student' } },
      { user_id: '4', member: null },
    ];
    expect(await loadBirthdaysToday(client({ data, error: null }))).toEqual([
      { id: '3', name: 'Asha' },
      { id: '1', name: 'Ravi' },
    ]);
  });
});
