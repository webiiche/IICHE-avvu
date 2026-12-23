import { describe, expect, it } from 'vitest';
import { academicDay, academicDayKeys } from '@/lib/academic-calendar';

const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

describe('college academic calendar', () => {
  it('names holidays, breaks and exam starts', () => {
    expect(academicDay('2026-12-25')).toEqual({ kind: 'holiday', title: 'Christmas' });
    expect(academicDay('2027-01-11')?.kind).toBe('break');
    expect(academicDay('2027-02-01')).toMatchObject({ kind: 'exam', detail: 'All higher semesters' });
    expect(academicDay('2026-12-24')).toBeUndefined();
  });

  it('marks every Sunday of the academic year as a holiday', () => {
    const cursor = new Date('2026-06-01T12:00:00Z');
    while (cursor.toISOString().slice(0, 10) <= '2027-06-30') {
      const day = cursor.toISOString().slice(0, 10);
      if (weekday(day) === 0) expect(academicDay(day)?.kind, day).toBe('holiday');
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  });

  it('has no unnamed holiday on a weekday except 9 November 2026, and keeps all exam starts', () => {
    const plainWeekdays = academicDayKeys('holiday').filter(
      (day) => academicDay(day)?.title === 'Holiday' && ![0, 6].includes(weekday(day)),
    );
    expect(plainWeekdays).toEqual(['2026-11-09']);
    expect(academicDayKeys('exam')).toHaveLength(15);
  });
});
