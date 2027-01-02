import type { SupabaseClient } from '@supabase/supabase-js';
import { eventEndFromForm, eventEndTime, istDayKey } from '@/lib/portal-date';
import { toLocalDateTimeValue } from '@/components/events/EventDateTimeFields';
import { readFormFee, saveFormFee } from '@/lib/registration-fee';

type Db = SupabaseClient<any, any, any>;
type Row = Record<string, any>;

/** Everything an admin can change on an event, as typed in the form. */
export type EventForm = {
  title: string;
  description: string;
  date: string;
  lastDay: string;
  endTime: string;
  location: string;
  duration: string;
  committeeId: string;
  budget: string;
  fee: string;
  prize: string;
  expected: string;
  guest: string;
  status: string;
};

const text = (value: unknown) => String(value ?? '').trim();

export function eventToForm(event: Row): EventForm {
  const lastDay = istDayKey(event.end_date);
  return {
    title: event.title ?? '',
    description: event.description ?? '',
    date: toLocalDateTimeValue(event.event_date || event.date),
    lastDay: lastDay === istDayKey(event.event_date || event.date) ? '' : lastDay,
    endTime: eventEndTime(event.end_date),
    location: event.location ?? '',
    duration: event.event_duration ?? '',
    committeeId: event.committee_id ?? '',
    budget: event.budget == null ? '' : String(event.budget),
    fee: event.registration_fee ?? '',
    prize: event.prize ?? '',
    expected: event.expected_participants == null ? '' : String(event.expected_participants),
    guest: event.guest_name ?? '',
    status: event.status ?? '',
  };
}

/** "₹1,000" → "₹1000": the payment reads the first number, so a comma would turn ₹1,000 into ₹1. */
export const cleanFee = (fee: string) => fee.trim().replace(/(\d),(?=\d)/g, '$1');

/** What a person pays for this fee text, in rupees. The same rule as form_fee_paise in the database. */
export const feeToPay = (fee: string) => Number(cleanFee(fee).match(/[0-9]+(?:\.[0-9]+)?/)?.[0] ?? 0);

/** Only the columns that really changed, so nothing else on the event is touched. */
export function eventChanges(event: Row, form: EventForm): { update: Row } | { error: string } {
  const before = eventToForm(event);
  const changed = (key: keyof EventForm) => text(form[key]) !== text(before[key]);
  const update: Row = {};

  if (!text(form.title)) return { error: 'Please write the title.' };
  if (!text(form.description)) return { error: 'Please write the description.' };
  if (changed('title')) update.title = text(form.title);
  if (changed('description')) update.description = text(form.description);

  if (changed('date') || changed('lastDay') || changed('endTime')) {
    if (!form.date) return { error: 'Please choose the date.' };
    const result = eventEndFromForm(form.date, form.lastDay, form.endTime);
    if ('error' in result) return result;
    if (changed('date')) update.date = update.event_date = new Date(form.date).toISOString();
    const ms = (end: string | null | undefined) => (end ? Date.parse(end) : 0);
    if (ms(result.end) !== ms(event.end_date)) update.end_date = result.end;
  }

  for (const [key, column] of [['location', 'location'], ['duration', 'event_duration'], ['prize', 'prize'], ['guest', 'guest_name'], ['committeeId', 'committee_id']] as const) {
    if (changed(key)) update[column] = text(form[key]) || null;
  }

  if (changed('fee')) {
    const pay = feeToPay(form.fee);
    if (pay > 0 && pay < 1) return { error: 'The fee has to be at least ₹1, or free.' };
    update.registration_fee = cleanFee(form.fee) || null;
  }
  if (changed('budget')) {
    const budget = Number(text(form.budget).replace(/,/g, ''));
    if (!Number.isFinite(budget) || budget < 0) return { error: 'The budget has to be a number.' };
    update.budget = text(form.budget) ? budget : null;
  }
  if (changed('expected')) {
    const people = Number(text(form.expected));
    if (!Number.isInteger(people) || people < 0) return { error: 'Expected participants has to be a whole number.' };
    update.expected_participants = text(form.expected) ? people : null;
  }
  if (changed('status') && form.status) update.status = form.status;
  return { update };
}

/** Saves the changed columns and notes in the event's edit history who changed what. */
export async function saveEventChanges(db: Db, event: Row, update: Row): Promise<void> {
  const { data: { user } } = await db.auth.getUser();
  if (!user) throw new Error('Please log in again.');
  const { data: fresh, error: readError } = await db.from('events').select('edit_history').eq('id', event.id).single();
  if (readError) throw new Error(readError.message);

  const now = new Date().toISOString();
  const changes = Object.fromEntries(
    Object.entries(update).filter(([column]) => column !== 'event_date').map(([column, to]) => [column, { from: event[column] ?? null, to }]),
  );
  const { data: saved, error } = await db
    .from('events')
    .update({
      ...update,
      edit_history: [...(Array.isArray(fresh?.edit_history) ? fresh.edit_history : []), { timestamp: now, edited_by: user.id, notes: 'Edited by an admin', changes }],
      last_edited_by: user.id,
      last_edited_at: now,
    })
    .eq('id', event.id)
    .select('id');
  if (error) throw new Error(error.message);
  if (!saved?.length) throw new Error('The changes were not saved. You may not have permission to edit this event.');

  // A free event must not keep charging the amount that was set on its registration form.
  if ('registration_fee' in update && feeToPay(update.registration_fee ?? '') === 0) {
    const { data: forms, error: formsError } = await db.from('forms').select('id').eq('event_id', event.id).eq('form_type', 'event_registration');
    if (formsError) throw new Error(`The event was saved, but its registration form could not be checked: ${formsError.message}`);
    for (const form of forms ?? []) {
      if ((await readFormFee(db, form.id)) > 0) await saveFormFee(db, form.id, 0);
    }
  }
}
