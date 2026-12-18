import { eventDayKeys, istDayKey } from '@/lib/portal-date';

/** Dispatched from the dashboard to preview the event-day celebration. */
export const EVENT_DAY_PREVIEW_EVENT = 'iiche-preview-event-day';

export type EventDayItem = {
  id: string;
  title: string;
  event_date?: string | null;
  end_date?: string | null;
  location?: string | null;
};

/** Events whose schedule covers today in IST. */
export function eventsHappeningToday(
  events: EventDayItem[] | null | undefined,
  now: Date = new Date(),
): EventDayItem[] {
  const today = istDayKey(now);
  if (!today) return [];
  return (events || []).filter((event) => eventDayKeys(event.event_date, event.end_date).includes(today));
}
