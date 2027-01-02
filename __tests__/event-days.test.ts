import { expect, test } from 'vitest';
import { eventDayKeys, eventEndFromDay, eventEndFromForm, eventEndTime, formatEventDays, formatEventTimes, shiftedEventEnd } from '../lib/portal-date';

test('multi-day events cover each day and keep their length when moved', () => {
  const start = new Date('2026-12-14T09:30:00+05:30').toISOString();
  const end = eventEndFromDay('2026-12-16');
  expect(eventDayKeys(start, end)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16']);
  expect(eventDayKeys(start, null)).toEqual(['2026-12-14']);
  expect(formatEventDays(start, end)).toBe('14/12/2026 – 16/12/2026 · 3 days');
  const moved = new Date('2026-12-30T10:00:00+05:30').toISOString();
  expect(eventDayKeys(moved, shiftedEventEnd(start, end, moved))).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
  expect(shiftedEventEnd(start, null, moved)).toBeNull();
});

test('an end time is kept, shown and checked', () => {
  const start = '2027-02-01T04:30:00+00:00';
  const end = eventEndFromDay('2027-02-01', '12:30');
  expect([eventEndTime(end), eventEndTime(eventEndFromDay('2027-02-01')), eventEndTime(null)]).toEqual(['12:30', '', '']);
  expect(formatEventDays(start, end)).toMatch(/^01\/02\/2027 10:00 am – 12:30 pm$/i);
  expect(formatEventDays(start, null)).toMatch(/^01\/02\/2027 10:00 am$/i);
  expect(formatEventDays(start, eventEndFromDay('2027-02-03', '17:00'))).toMatch(/^01\/02\/2027 10:00 am – 03\/02\/2027 05:00 pm · 3 days$/i);
  expect([formatEventTimes('2027-02-01'), formatEventTimes('2027-02-01T00:00:00+00:00'), formatEventTimes(null)]).toEqual(['', '', '']);
  // Moving the event keeps the end time, unless it would end before it starts.
  expect(shiftedEventEnd(start, end, '2027-02-05T04:30:00Z')).toBe('2027-02-05T12:30:00+05:30');
  expect(shiftedEventEnd(start, end, '2027-02-05T10:30:00Z')).toBeNull();
  expect(eventEndFromForm('2027-02-01T10:00', '', '12:30')).toEqual({ end });
  expect(eventEndFromForm('2027-02-01T10:00', '2027-02-01', '')).toEqual({ end: null });
  expect(eventEndFromForm('2027-02-01T10:00', '2027-02-02', '09:00')).toEqual({ end: '2027-02-02T09:00:00+05:30' });
  expect(eventEndFromForm('2027-02-01T10:00', '', '10:00')).toHaveProperty('error');
  expect(eventEndFromForm('2027-02-01T10:00', '2027-01-31', '')).toHaveProperty('error');
});
