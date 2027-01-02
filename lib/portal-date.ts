const IST = 'Asia/Kolkata';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Calendar date from YYYY-MM-DD (no timezone shift). */
function fromIsoDay(year: number, month: number, day: number): Date | null {
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return d;
}

export function parsePortalDate(value: string | number | Date | null | undefined): Date | null {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  const raw = String(value).trim();
  const isoDay = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s]00:00:00(?:\.\d+)?(?:Z)?)?$/);
  if (isoDay) return fromIsoDay(Number(isoDay[1]), Number(isoDay[2]), Number(isoDay[3]));

  const dmy = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (dmy) {
    let year = Number(dmy[3]);
    if (dmy[3].length === 2) year += 2000;
    return fromIsoDay(year, Number(dmy[2]), Number(dmy[1]));
  }

  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatIstParts(d: Date, withTime: boolean): { day: string; month: string; year: string; time?: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(withTime
      ? { hour: '2-digit', minute: '2-digit', hour12: true }
      : {}),
  }).formatToParts(d);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value || '';
  const time = withTime ? `${get('hour')}:${get('minute')} ${get('dayPeriod')}`.replace(/\s+/g, ' ').trim() : undefined;
  return { day: get('day'), month: get('month'), year: get('year'), time };
}

/** Display dates as DD/MM/YYYY. */
export function formatPortalDate(value: string | number | Date | null | undefined): string {
  if (value == null || value === '') return '';
  const raw = String(value).trim();
  const isoDay = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s]00:00:00(?:\.\d+)?(?:Z)?)?$/);
  if (isoDay) return `${isoDay[3]}/${isoDay[2]}/${isoDay[1]}`;

  const d = parsePortalDate(value);
  if (!d) return '';
  const { day, month, year } = formatIstParts(d, false);
  return `${day}/${month}/${year}`;
}

/** Display timestamps as DD/MM/YYYY HH:MM AM/PM (IST). */
export function formatPortalDateTime(value: string | number | Date | null | undefined): string {
  if (value == null || value === '') return '';
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return formatPortalDate(raw);
  const d = parsePortalDate(value);
  if (!d) return '';
  const { day, month, year, time } = formatIstParts(d, true);
  return time ? `${day}/${month}/${year} ${time}` : `${day}/${month}/${year}`;
}

/** YYYY-MM-DD of a timestamp in IST. */
export function istDayKey(value: string | number | Date | null | undefined): string {
  const d = parsePortalDate(value);
  if (!d) return '';
  const { day, month, year } = formatIstParts(d, false);
  return `${year}-${month}-${day}`;
}

/** The end of an event in IST. Without an end time it is 23:59, which only says which day it ends. */
export function eventEndFromDay(day: string | null | undefined, time = '23:59'): string | null {
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day}T${time || '23:59'}:00+05:30` : null;
}

/** The end time that was set, as "HH:mm" in IST. Empty when only the last day is known. */
export function eventEndTime(end: string | null | undefined): string {
  const time = end ? new Date(end).getTime() : NaN;
  if (Number.isNaN(time)) return '';
  const clock = new Date(time + 330 * 60_000).toISOString().slice(11, 16);
  return clock === '23:59' ? '' : clock;
}

/** The end to save for what was typed. start is "YYYY-MM-DDTHH:mm"; the last day and the end time may be empty. */
export function eventEndFromForm(start: string, lastDay: string, endTime: string): { end: string | null } | { error: string } {
  const day = start.slice(0, 10);
  if (day && lastDay && lastDay < day) return { error: 'The last day has to be on or after the first day.' };
  if (day && lastDay > day) return { end: eventEndFromDay(lastDay, endTime) };
  if (!day || !endTime) return { end: null };
  if (endTime <= start.slice(11, 16)) return { error: 'The end time has to be after the start time.' };
  return { end: eventEndFromDay(day, endTime) };
}

/** Every IST day an event covers, first to last. One-day events give one day. */
export function eventDayKeys(start: string | null | undefined, end?: string | null): string[] {
  const first = istDayKey(start);
  if (!first) return [];
  const last = istDayKey(end);
  if (!last || last <= first) return [first];
  const days: string[] = [];
  const cursor = new Date(`${first}T12:00:00Z`);
  while (days.length < 60) {
    const key = cursor.toISOString().slice(0, 10);
    days.push(key);
    if (key >= last) break;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

/** New end_date when an event moves to a new start, keeping its number of days and its end time. */
export function shiftedEventEnd(oldStart: string | null | undefined, oldEnd: string | null | undefined, newStart: string): string | null {
  const length = eventDayKeys(oldStart, oldEnd).length;
  const first = istDayKey(newStart);
  const endTime = eventEndTime(oldEnd);
  if (!first) return null;
  if (length <= 1) {
    const end = endTime ? eventEndFromDay(first, endTime) : null;
    return end && Date.parse(end) > Date.parse(newStart) ? end : null;
  }
  const last = new Date(`${first}T12:00:00Z`);
  last.setUTCDate(last.getUTCDate() + length - 1);
  return eventEndFromDay(last.toISOString().slice(0, 10), endTime);
}

const clockText = (value: string) => formatPortalDateTime(value).slice(11);

/** "10:00 am – 12:30 pm", or only the start when no end time is set. Empty for a date without a time. */
export function formatEventTimes(start: string | null | undefined, end?: string | null): string {
  if (!start || !parsePortalDate(start) || /^\d{4}-\d{2}-\d{2}(?:[T\s]00:00:00(?:\.\d+)?(?:Z|\+00(?::?00)?)?)?$/.test(start)) return '';
  return end && eventEndTime(end) ? `${clockText(start)} – ${clockText(end)}` : clockText(start);
}

/** "12/12/2026 – 14/12/2026 · 3 days" for multi-day events, the date and times otherwise. Times show on both once an end time is set. */
export function formatEventDays(start: string | null | undefined, end?: string | null): string {
  const days = eventDayKeys(start, end);
  const times = end && eventEndTime(end) ? formatEventTimes(start, end) : '';
  if (days.length <= 1) return times ? `${formatPortalDate(start)} ${times}` : formatPortalDateTime(start);
  if (times) return `${formatPortalDateTime(start)} – ${formatPortalDateTime(end)} · ${days.length} days`;
  return `${formatPortalDate(days[0])} – ${formatPortalDate(days[days.length - 1])} · ${days.length} days`;
}

export function toIsoDate(value: string | number | Date | null | undefined): string {
  const d = parsePortalDate(value);
  if (!d) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Insert slashes while typing: DD/ → DD/MM/ → DD/MM/YYYY. */
export function maskTypedDate(raw: string, previous = ''): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  const prevDigits = previous.replace(/\D/g, '');
  const adding = digits.length > prevDigits.length;
  if (digits.length <= 2) {
    return adding && digits.length === 2 ? `${digits}/` : digits;
  }
  if (digits.length <= 4) {
    const body = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return adding && digits.length === 4 ? `${body}/` : body;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function typedDateToIso(masked: string): string | null {
  const four = masked.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const two = masked.match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
  const m = four || two;
  if (!m) return null;
  let year = Number(m[3]);
  if (m[3].length === 2) year += 2000;
  const month = Number(m[2]);
  const day = Number(m[1]);
  const d = fromIsoDay(year, month, day);
  return d ? `${year}-${pad2(month)}-${pad2(day)}` : null;
}

export function isoDateToTyped(iso: string | null | undefined): string {
  if (!iso) return '';
  return formatPortalDate(iso.split('T')[0]);
}
