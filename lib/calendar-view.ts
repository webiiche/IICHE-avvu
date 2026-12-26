import { academicDay } from '@/lib/academic-calendar';
import { eventDayKeys, istDayKey } from '@/lib/portal-date';

/** Dates here are days in India written as YYYY-MM-DD, so the calendar is the same wherever the reader is. */
export type CalendarView = 'day' | 'week' | 'month' | 'year';
export type CalendarCategory = 'event' | 'proposed' | 'meeting' | 'holiday' | 'break' | 'exam';

export const CATEGORY_LABELS: Record<CalendarCategory, string> = {
  event: 'Events',
  proposed: 'Waiting for approval',
  meeting: 'Meetings',
  holiday: 'Holidays',
  break: 'Winter break',
  exam: 'Exams start',
};

/** The same for one of them. */
export const KIND_LABELS: Record<CalendarCategory, string> = { ...CATEGORY_LABELS, event: 'Event', meeting: 'Meeting', holiday: 'Holiday' };

export type CalendarItem = {
  key: string;
  category: CalendarCategory;
  title: string;
  days: string[];
  /** Minutes after midnight in India. Null when it takes the whole day or its time is not known. */
  from: number | null;
  /** Where its block ends in the day and week view: an hour later when the real end is not known. */
  to: number | null;
  /** The real end on the same day, when it is known. */
  until: number | null;
  place: string;
  detail: string;
  /** Null for the college calendar, which has no page. */
  href: string | null;
};

type Named = { name?: string | null } | { name?: string | null }[] | null | undefined;
const nameOf = (value: Named) => (Array.isArray(value) ? value[0] : value)?.name || '';

const NOT_SHOWN = ['cancelled', 'rejected'];
const APPROVED = ['active', 'in_progress', 'completed', 'faculty_approved'];

/** Minutes after midnight in India, or null for a date without a time. */
export function istMinutes(value: string | null | undefined): number | null {
  const raw = String(value ?? '').trim();
  // istDayKey also reads these as a day only.
  if (!raw || /^\d{4}-\d{2}-\d{2}(?:[T\s]00:00:00(?:\.\d+)?(?:Z|\+00(?::?00)?)?)?$/.test(raw)) return null;
  const time = new Date(raw).getTime();
  if (Number.isNaN(time)) return null;
  const minutes = (Math.floor(time / 60_000) + 330) % 1440;
  return minutes === 0 ? null : minutes;
}

/** "10 am", or "10 am – 12:30 pm" when the end is known. */
export function timeText(item: Pick<CalendarItem, 'from' | 'until'>): string {
  if (item.from === null) return 'All day';
  return item.until === null ? clock(item.from) : `${clock(item.from)} – ${clock(item.until)}`;
}

export function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const rest = minutes % 60;
  return `${hour % 12 || 12}${rest ? `:${String(rest).padStart(2, '0')}` : ''} ${hour < 12 ? 'am' : 'pm'}`;
}

/** The rows of the events and meetings tables, as the calendar shows them. */
export function calendarItems(events: any[], meetings: any[]): CalendarItem[] {
  const items: CalendarItem[] = [];
  for (const event of events) {
    const status = String(event.status || '').toLowerCase();
    if (NOT_SHOWN.includes(status)) continue;
    const start = event.date || event.event_date || '';
    const days = eventDayKeys(start, event.end_date);
    if (days.length === 0) continue;
    const from = days.length > 1 ? null : istMinutes(start);
    const end = from !== null && event.end_date ? istMinutes(event.end_date) : null;
    // An end at 23:59 only says which day it ends (eventEndFromDay).
    const until = from !== null && end !== null && end > from && end !== 1439 ? end : null;
    items.push({
      key: `event:${event.id}`,
      category: APPROVED.includes(status) ? 'event' : 'proposed',
      title: event.title || 'Event',
      days,
      from,
      to: from === null ? null : until ?? Math.min(from + 60, 1440),
      until,
      place: event.location || '',
      detail: nameOf(event.committees) || 'Chapter event',
      href: `/dashboard/event-detail/${event.id}`,
    });
  }
  for (const meeting of meetings) {
    if (String(meeting.status || '').toLowerCase() === 'cancelled') continue;
    const start = meeting.meeting_date || '';
    const day = istDayKey(start);
    if (!day) continue;
    const from = istMinutes(start);
    const until = from !== null && Number(meeting.duration) > 0 ? Math.min(from + Number(meeting.duration), 1440) : null;
    items.push({
      key: `meeting:${meeting.id}`,
      category: 'meeting',
      title: meeting.title || 'Meeting',
      days: [day],
      from,
      to: from === null ? null : until ?? Math.min(from + 60, 1440),
      until,
      place: meeting.location || '',
      detail: nameOf(meeting.committee) || 'Meeting',
      href: `/dashboard/meetings/${meeting.id}`,
    });
  }
  return items;
}

/** What is on each day: the ones that take the whole day first, longest first, then by time. */
export function itemsByDay(items: CalendarItem[]): Map<string, CalendarItem[]> {
  const map = new Map<string, CalendarItem[]>();
  for (const item of items) for (const day of item.days) map.set(day, [...(map.get(day) ?? []), item]);
  map.forEach((list) => list.sort((a, b) => (a.from ?? -1) - (b.from ?? -1) || b.days.length - a.days.length || a.title.localeCompare(b.title)));
  return map;
}

/** The college calendar of one day. Ordinary Sundays and Saturdays off have no name, so only their number is coloured. */
export function collegeItem(day: string): CalendarItem | null {
  const found = academicDay(day);
  if (!found || found.title === 'Holiday') return null;
  return { key: `college:${day}`, category: found.kind, title: found.title, days: [day], from: null, to: null, until: null, place: '', detail: found.detail ?? 'College calendar', href: null };
}

const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const keyOf = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(day: string, count: number): string {
  const date = noon(day);
  date.setUTCDate(date.getUTCDate() + count);
  return keyOf(date);
}

/** The Monday of the week of this day. */
export function weekStart(day: string): string {
  return addDays(day, -((noon(day).getUTCDay() + 6) % 7));
}

export function weekDays(day: string): string[] {
  const monday = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Whole weeks that cover the month, so the first and last can hold days of the months next to it. */
export function monthWeeks(month: string): string[][] {
  const weeks: string[][] = [];
  for (let monday = weekStart(`${month}-01`); monday.slice(0, 7) <= month; monday = addDays(monday, 7)) weeks.push(weekDays(monday));
  return weeks;
}

/** One step back or forward. A new month or year opens at today when it holds today, and at its first day otherwise. */
export function stepDay(view: CalendarView, day: string, by: 1 | -1, today: string): string {
  if (view === 'day') return addDays(day, by);
  if (view === 'week') return addDays(day, by * 7);
  const [year, month] = day.split('-').map(Number);
  const next = view === 'month' ? new Date(Date.UTC(year, month - 1 + by, 1, 12)) : new Date(Date.UTC(year + by, 0, 1, 12));
  const length = view === 'month' ? 7 : 4;
  const first = keyOf(next);
  return today.slice(0, length) === first.slice(0, length) ? today : first;
}

export function dayText(day: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(noon(day));
}

export function periodTitle(view: CalendarView, day: string): string {
  if (view === 'year') return day.slice(0, 4);
  if (view === 'day') return dayText(day, { day: 'numeric', month: 'short', year: 'numeric' });
  if (view === 'month') return dayText(day, { month: 'long', year: 'numeric' });
  const days = weekDays(day);
  const [first, last] = [days[0], days[6]];
  if (first.slice(0, 7) === last.slice(0, 7)) return dayText(first, { month: 'long', year: 'numeric' });
  const year = first.slice(0, 4) === last.slice(0, 4) ? '' : ` ${first.slice(0, 4)}`;
  return `${dayText(first, { month: 'short' })}${year} – ${dayText(last, { month: 'short', year: 'numeric' })}`;
}

export type PlacedItem = { item: CalendarItem; from: number; to: number; column: number; columns: number };

/** Puts items that are on at the same time side by side. */
export function placeTimed(items: CalendarItem[]): PlacedItem[] {
  const placed: PlacedItem[] = [];
  let group: PlacedItem[] = [];
  let groupEnd = 0;
  const close = () => {
    const columns = Math.max(0, ...group.map((one) => one.column + 1));
    group.forEach((one) => { one.columns = columns; });
    group = [];
  };
  const timed = items.filter((item) => item.from !== null).sort((a, b) => a.from! - b.from! || b.to! - a.to!);
  for (const item of timed) {
    const from = item.from!;
    // Shorter ones still get room for a line of text.
    const to = Math.max(item.to!, from + 30);
    if (from >= groupEnd) close();
    let column = 0;
    while (group.some((one) => one.column === column && one.to > from)) column += 1;
    const one = { item, from, to, column, columns: 1 };
    group.push(one);
    placed.push(one);
    groupEnd = group.length === 1 ? to : Math.max(groupEnd, to);
  }
  close();
  return placed;
}
