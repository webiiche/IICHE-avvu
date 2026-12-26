import type { LandingEvent } from '@/lib/landing';
import { eventDayKeys, formatEventDays, istDayKey } from '@/lib/portal-date';

/** The day of an event in large numbers. */
export default function EventDate({ event }: { event: Pick<LandingEvent, 'start' | 'end'> }) {
  const days = eventDayKeys(event.start, event.end);
  const first = days[0] ?? istDayKey(event.start);
  const last = days.at(-1) ?? first;
  const month = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  const number = (day: string) => Number(day.slice(8));
  return (
    <p className="lp-date">
      <span className="sr-only">{formatEventDays(event.start, event.end)}</span>
      <strong aria-hidden>{number(first)}{last !== first && `–${number(last)}`}</strong>
      <span aria-hidden>{month(first)}{month(last) !== month(first) && `–${month(last)}`} {last.slice(0, 4)}</span>
    </p>
  );
}
