import { createHash } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { formatEventTimes, istDayKey } from '@/lib/portal-date';
import { sendWebPushToUsers } from '@/lib/push/send-web-push';

/** Reminders for people registered for an event: the day before, and in the last hour. */
export type ReminderKind = 'day' | 'hour';
type EventRow = { id: string; title: string; event_date: string | null; date?: string | null; location?: string | null };

const HOUR = 60 * 60_000;
/** Nobody gets the day-before reminder at night. */
const MORNING = 9;

export function dueReminder(event: Pick<EventRow, 'event_date' | 'date'>, now: number): ReminderKind | null {
  const start = event.event_date || event.date;
  if (!start) return null;
  const left = Date.parse(start) - now;
  if (left > 0 && left <= HOUR) return formatEventTimes(start) ? 'hour' : null;
  const istHour = new Date(now + 5.5 * HOUR).getUTCHours();
  return istHour >= MORNING && istDayKey(start) === istDayKey(new Date(now + 24 * HOUR)) ? 'day' : null;
}

export function reminderText(event: EventRow, kind: ReminderKind): { title: string; message: string } {
  const time = formatEventTimes(event.event_date || event.date);
  const place = event.location?.trim() ? ` at ${event.location.trim()}` : '';
  return kind === 'hour'
    ? { title: `Starting soon: ${event.title}`, message: `Starts at ${time}${place}. See you there!` }
    : { title: `Tomorrow: ${event.title}`, message: `You are registered. It starts tomorrow${time ? ` at ${time}` : ''}${place && time ? `,${place}` : place}.` };
}

/** The same reminder for the same person always has the same id, so the database refuses a second one. */
export function reminderId(eventId: string, start: string, kind: ReminderKind, userId: string): string {
  const hex = createHash('sha256').update(`event-reminder:${eventId}:${Date.parse(start)}:${kind}:${userId}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Sends every reminder that is due and was not sent yet. Safe to call as often as you like. */
export async function sendDueEventReminders(db: SupabaseClient<any, any, any>, now = Date.now()): Promise<number> {
  const { data: events, error } = await db
    .from('events')
    .select('id, title, event_date, date, location')
    .in('status', ['active', 'in_progress'])
    .gt('event_date', new Date(now).toISOString())
    .lt('event_date', new Date(now + 48 * HOUR).toISOString());
  if (error) throw new Error(error.message);

  let sent = 0;
  for (const event of (events ?? []) as EventRow[]) {
    const kind = dueReminder(event, now);
    if (!kind) continue;
    const type = `event_reminder_${kind}`;
    const start = event.event_date as string;

    const [done, people] = await Promise.all([
      db.from('notifications').select('id, user_id').eq('type', type).eq('related_id', event.id).limit(1000),
      db.from('event_participants').select('user_id, participant_email').eq('event_id', event.id).limit(5000),
    ]);
    if (done.error || people.error) throw new Error((done.error || people.error)!.message);
    // Someone already has it: this reminder went out. People may have deleted theirs, so they are not asked again.
    if ((done.data ?? []).some((row) => row.id === reminderId(event.id, start, kind, row.user_id))) continue;
    if (!people.data?.length) continue;

    const { data: profiles, error: profilesError } = await db.from('profiles').select('id, email').eq('approved', true).limit(5000);
    if (profilesError) throw new Error(profilesError.message);
    const ids = new Set(people.data.map((person) => person.user_id).filter(Boolean));
    const emails = new Set(people.data.map((person) => String(person.participant_email ?? '').trim().toLowerCase()).filter(Boolean));
    const members = (profiles ?? []).filter((profile) => ids.has(profile.id) || emails.has(String(profile.email ?? '').trim().toLowerCase()));
    if (!members.length) continue;

    const { title, message } = reminderText(event, kind);
    const link = `/dashboard/event-detail/${event.id}`;
    const { data: added, error: addError } = await db
      .from('notifications')
      .upsert(
        members.map(({ id }) => ({ id: reminderId(event.id, start, kind, id), user_id: id, type, title, message, link, related_id: event.id, read: false })),
        { onConflict: 'id', ignoreDuplicates: true },
      )
      .select('user_id');
    if (addError) throw new Error(addError.message);
    if (!added?.length) continue;
    sent += added.length;
    await sendWebPushToUsers(added.map((row) => row.user_id), { title, body: message, url: link, tag: `event-${event.id}-${kind}` });
  }
  return sent;
}
