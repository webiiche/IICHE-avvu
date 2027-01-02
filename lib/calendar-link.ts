import { eventDayKeys, eventEndTime } from '@/lib/portal-date';
import { escapeIcs } from '@/lib/meeting-email-builder';

export type CalendarEntry = {
  id: string;
  title: string;
  /** A timestamp, or only a day (YYYY-MM-DD) when the time is not known. */
  start: string;
  /** When it ends: the last day, and the end time if one is set. */
  end?: string | null;
  /** Minutes, or what someone typed in the proposal, such as "2 hours". */
  duration?: number | string | null;
  location?: string | null;
  details?: string | null;
  url?: string | null;
};

/** "2 hours", "90 min", "1.5 hrs" -> minutes. Anything else (or nothing) counts as one hour. */
export function durationMinutes(duration: number | string | null | undefined): number {
  if (typeof duration === 'number') return duration > 0 ? duration : 60;
  const match = String(duration ?? '').trim().match(/^(\d+(?:\.\d+)?)\s*(h|hrs?|hours?|m|mins?|minutes?)$/i);
  const minutes = match ? Math.round(Number(match[1]) * (/^h/i.test(match[2]) ? 60 : 1)) : 0;
  return minutes > 0 ? minutes : 60;
}

/** Calendar times: whole days (the end day is not included, as calendars expect) or exact times in UTC. */
function span(entry: CalendarEntry): { allDay: boolean; from: string; to: string; endsAt: number } | null {
  const days = eventDayKeys(entry.start, entry.end);
  if (!days.length) return null;
  if (days.length > 1 || /^\d{4}-\d{2}-\d{2}$/.test(entry.start)) {
    const after = new Date(`${days[days.length - 1]}T12:00:00Z`);
    after.setUTCDate(after.getUTCDate() + 1);
    const next = after.toISOString().slice(0, 10);
    return {
      allDay: true,
      from: days[0].replace(/-/g, ''),
      to: next.replace(/-/g, ''),
      endsAt: Date.parse(`${next}T00:00:00+05:30`),
    };
  }
  const start = new Date(entry.start);
  const set = entry.end && eventEndTime(entry.end) ? new Date(entry.end) : null;
  const end = set && set > start ? set : new Date(start.getTime() + durationMinutes(entry.duration) * 60_000);
  const utc = (d: Date) => `${d.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`;
  return { allDay: false, from: utc(start), to: utc(end), endsAt: end.getTime() };
}

export function isOver(entry: CalendarEntry, now: number = Date.now()): boolean {
  const when = span(entry);
  return !when || when.endsAt < now;
}

const details = (entry: CalendarEntry) => [entry.details?.trim(), entry.url].filter(Boolean).join('\n\n');

export function googleCalendarUrl(entry: CalendarEntry): string {
  const when = span(entry);
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: entry.title,
    dates: when ? `${when.from}/${when.to}` : '',
    // Long texts make the address too long to open.
    details: details({ ...entry, details: entry.details?.slice(0, 800) }),
    location: entry.location ?? '',
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}

/** A calendar file for Apple Calendar, Outlook and others, with a reminder. */
export function calendarFile(entry: CalendarEntry): string {
  const when = span(entry);
  if (!when) return '';
  const text = (value: string) => escapeIcs(value.replace(/\r\n?/g, '\n'));
  const day = when.allDay ? ';VALUE=DATE' : '';
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AIChE and IIChE AVVU SC//Portal//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${entry.id}@iicheavvu.in`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
    `DTSTART${day}:${when.from}`,
    `DTEND${day}:${when.to}`,
    `SUMMARY:${text(entry.title)}`,
    `DESCRIPTION:${text(details(entry))}`,
    `LOCATION:${text(entry.location ?? '')}`,
    'BEGIN:VALARM',
    // The evening before for whole days, otherwise 30 minutes before.
    `TRIGGER:${when.allDay ? '-PT6H' : '-PT30M'}`,
    'ACTION:DISPLAY',
    `DESCRIPTION:${text(entry.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
