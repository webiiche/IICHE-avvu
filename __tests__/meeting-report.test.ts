import { describe, expect, it } from 'vitest';
import { buildMeetingReport, formatTimeSpent, isMeetingLive, meetingReportText } from '@/lib/meeting-report';

const start = '2026-12-22T10:00:00.000Z';
const at = (minutes: number) => new Date(start).getTime() + minutes * 60_000;
const room = { meeting_date: start, duration: 60, status: 'scheduled', meeting_link: 'https://portal.test/meet/abc' };
const hall = { meeting_date: start, duration: 60, status: 'scheduled', meeting_type: 'offline', location: 'Hall 1' };

describe('isMeetingLive', () => {
  it('follows who is in a portal room, not the clock', () => {
    expect(isMeetingLive(room, 0, at(10))).toBe(false);
    expect(isMeetingLive(room, 1, at(-5))).toBe(true);
    expect(isMeetingLive(room, 2, at(90))).toBe(true);
    expect(isMeetingLive({ ...room, status: 'completed' }, 2, at(50))).toBe(true);
  });

  it('uses the scheduled time for meetings outside the portal', () => {
    expect(isMeetingLive(hall, 0, at(-1))).toBe(false);
    expect(isMeetingLive(hall, 0, at(0))).toBe(true);
    expect(isMeetingLive(hall, 0, at(60))).toBe(false);
    expect(isMeetingLive({ ...hall, status: 'completed' }, 0, at(10))).toBe(false);
  });

  it('is never live when cancelled', () => {
    expect(isMeetingLive({ ...room, status: 'cancelled' }, 3, at(10))).toBe(false);
  });
});

describe('formatTimeSpent', () => {
  it('reads naturally', () => {
    expect([0, 59, 60, 3599, 3600, 5400].map(formatTimeSpent)).toEqual(['0s', '59s', '1 min', '59 min', '1h', '1h 30 min']);
  });
});

describe('buildMeetingReport', () => {
  const report = buildMeetingReport({
    meeting: { ...hall, title: 'Planning' },
    participants: [
      { id: 'a', name: 'Asha', live_total_seconds: 600, joined_portal_room: true },
      { id: 'b', name: 'Bala', live_total_seconds: 1800, joined_portal_room: true },
      { id: 'c', name: 'Chitra' },
      { id: 'd', name: 'Dev' },
    ],
    attendance: [
      { user_id: 'c', status: 'present' },
      { user_id: 'a', status: 'absent' },
    ],
    minutes: 'Agreed the date.',
    feedback: [{ rating: 5, comment: 'Useful' }, { rating: 4 }],
  });

  it('lists people who joined or were marked present, longest first', () => {
    expect(report.attendees.map((p) => p.name)).toEqual(['Bala', 'Asha', 'Chitra']);
  });

  it('summarises attendance, time and feedback', () => {
    const summary = report.summary.join(' ');
    expect(summary).toContain('3 of 4 people attended');
    expect(summary).toContain('Average time in the room was 20 min. Bala stayed longest (30 min)');
    expect(summary).toContain('4.5 out of 5 from 2 people');
  });

  it('exports time, minutes and comments as text', () => {
    const text = meetingReportText(report);
    expect(text).toContain('- Bala: 30 min');
    expect(text).toContain('- Chitra: Time not tracked');
    expect(text).toContain('Agreed the date.');
    expect(text).toContain('- Useful');
  });
});
