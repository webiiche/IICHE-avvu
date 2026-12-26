import { describe, expect, it } from 'vitest';
import { calendarItems, clock, collegeItem, istMinutes, itemsByDay, monthWeeks, periodTitle, placeTimed, stepDay, weekStart } from '@/lib/calendar-view';

describe('calendar', () => {
  it('reads times in India and knows dates without a time', () => {
    expect(istMinutes('2027-01-06T04:30:00+00:00')).toBe(600);
    expect(istMinutes('2027-01-06T20:00:00+00:00')).toBe(90);
    expect(['2027-01-06', '2027-01-06T00:00:00+00:00', '2027-01-05T18:30:00+00:00', '', null].map(istMinutes)).toEqual([null, null, null, null, null]);
    expect([600, 750, 0, 1439].map(clock)).toEqual(['10 am', '12:30 pm', '12 am', '11:59 pm']);
  });

  it('gives each row its category, days and length', () => {
    const items = calendarItems(
      [
        { id: 'a', title: 'Talk', status: 'active', date: '2027-01-06T04:30:00+00:00', end_date: '2027-01-06T07:00:00+00:00' },
        { id: 'b', title: 'Fest', status: 'pending_ec_approval', event_date: '2027-01-30T04:30:00+00:00', end_date: '2027-02-01T18:29:00+00:00' },
        { id: 'c', title: 'Off', status: 'cancelled', date: '2027-01-06T04:30:00+00:00' },
        { id: 'd', title: 'One day', status: 'completed', date: '2027-01-06T04:30:00+00:00', end_date: '2027-01-06T18:29:00+00:00' },
        { id: 'e', title: 'No date', status: 'active' },
      ],
      [{ id: 'm', title: 'Plan', meeting_date: '2027-01-06T03:30:00+00:00', duration: 30 }],
    );
    expect(items.map((item) => [item.key, item.category, item.days.length, item.from, item.to, item.until])).toEqual([
      ['event:a', 'event', 1, 600, 750, 750],
      ['event:b', 'proposed', 3, null, null, null],
      ['event:d', 'event', 1, 600, 660, null],
      ['meeting:m', 'meeting', 1, 540, 570, 570],
    ]);
    expect(itemsByDay(items).get('2027-01-06')?.map((item) => item.key)).toEqual(['meeting:m', 'event:d', 'event:a']);
    expect(itemsByDay(items).has('2027-02-01')).toBe(true);
  });

  it('makes whole weeks from Monday', () => {
    expect(weekStart('2027-01-03')).toBe('2026-12-28');
    const weeks = monthWeeks('2027-01');
    expect([weeks.length, weeks[0][0], weeks.at(-1)?.[6]]).toEqual([5, '2026-12-28', '2027-01-31']);
    expect(monthWeeks('2027-02')).toHaveLength(4);
    expect(monthWeeks('2026-12').at(-1)?.[6]).toBe('2027-01-03');
  });

  it('steps through each view', () => {
    const today = '2026-12-26';
    expect(stepDay('day', '2026-12-31', 1, today)).toBe('2027-01-01');
    expect(stepDay('week', '2027-01-01', -1, today)).toBe('2026-12-25');
    expect(stepDay('month', '2027-01-31', 1, today)).toBe('2027-02-01');
    expect(stepDay('month', '2027-01-31', -1, today)).toBe(today);
    expect(stepDay('year', '2027-05-04', -1, today)).toBe(today);
    expect(periodTitle('week', '2026-12-30')).toBe('Dec 2026 – Jan 2027');
    expect(periodTitle('month', '2027-01-06')).toBe('January 2027');
  });

  it('puts overlapping items side by side', () => {
    const at = (key: string, from: number, to: number) => ({ key, from, to }) as never;
    const placed = placeTimed([at('a', 600, 720), at('b', 630, 660), at('c', 670, 700), at('d', 720, 780)]);
    expect(placed.map((one) => [one.item.key, one.column, one.columns])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 1, 2], ['d', 0, 1]]);
  });

  it('names holidays but not ordinary Sundays', () => {
    expect(collegeItem('2026-12-25')?.title).toBe('Christmas');
    expect(collegeItem('2026-12-27')).toBeNull();
  });
});
