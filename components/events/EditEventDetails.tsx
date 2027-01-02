'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Save, X } from 'lucide-react';
import toast from 'react-hot-toast';
import EventDateTimeFields, { EventEndTimeField } from '@/components/events/EventDateTimeFields';
import { eventChanges, eventToForm, feeToPay, saveEventChanges, type EventForm } from '@/lib/event-edit';
import { createClient } from '@/lib/supabase/client';

const INPUT = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500';
const LABEL = 'block text-sm font-medium text-gray-700 mb-1';
const STATUSES: [string, string][] = [
  ['pending_head_approval', 'Waiting for the wing executive'],
  ['pending_ec_approval', 'Waiting for office bearers'],
  ['pending_faculty_approval', 'Waiting for faculty'],
  ['active', 'Active (approved)'],
  ['completed', 'Completed'],
  ['rejected_by_head', 'Rejected'],
  ['cancelled', 'Cancelled'],
];

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className={LABEL}>{label}</span>
      {children}
    </label>
  );
}

/** Every detail of an event in one form, for admins. */
export default function EditEventDetails({ eventId, onClose, onSaved }: { eventId: string; onClose: () => void; onSaved: () => void }) {
  const [supabase] = useState(() => createClient());
  const [event, setEvent] = useState<Record<string, any> | null>(null);
  const [form, setForm] = useState<EventForm | null>(null);
  const [wings, setWings] = useState<{ id: string; name: string }[]>([]);
  const [formFee, setFormFee] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let gone = false;
    void (async () => {
      const [row, committees, forms] = await Promise.all([
        supabase.from('events').select('*').eq('id', eventId).single(),
        supabase.from('committees').select('id, name').order('name'),
        supabase.from('forms').select('settings').eq('event_id', eventId).eq('form_type', 'event_registration'),
      ]);
      if (gone) return;
      if (row.error || !row.data) {
        toast.error('The event could not be loaded. Please try again.');
        onClose();
        return;
      }
      setEvent(row.data);
      setForm(eventToForm(row.data));
      setWings(committees.data ?? []);
      setFormFee(Math.max(0, ...(forms.data ?? []).map((f) => Number((f.settings as any)?.fee_inr) || 0)));
    })();
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const set = (key: keyof EventForm) => (e: { target: { value: string } }) => setForm((now) => now && { ...now, [key]: e.target.value });

  async function save() {
    if (!event || !form) return;
    const result = eventChanges(event, form);
    if ('error' in result) return void toast.error(result.error);
    if (!Object.keys(result.update).length) return onClose();
    setSaving(true);
    try {
      await saveEventChanges(supabase, event, result.update);
      toast.success('Event updated');
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The event could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const pay = form ? feeToPay(form.fee) || (form.fee.trim() === (event?.registration_fee ?? '').trim() ? formFee : 0) : 0;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 sm:p-4" role="dialog" aria-modal="true" aria-label="Edit event">
      <form
        onSubmit={(e) => { e.preventDefault(); void save(); }}
        className="portal-window flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-2xl"
      >
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <h2 className="text-xl font-bold text-gray-900">Edit event</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-gray-500 hover:text-gray-700"><X className="h-6 w-6" /></button>
        </div>
        {!form ? (
          <p className="px-5 pb-8 text-gray-600">Loading…</p>
        ) : (
          <div className="grid flex-1 gap-4 overflow-y-auto px-5 pb-4 sm:grid-cols-2">
            <Field label="Title" wide><input value={form.title} onChange={set('title')} className={INPUT} /></Field>
            <Field label="Description" wide><textarea value={form.description} onChange={set('description')} rows={6} className={INPUT} /></Field>
            <EventDateTimeFields value={form.date} onChange={(date) => setForm({ ...form, date })} inputClassName={INPUT} labelClassName={LABEL} />
            <Field label="Last day (if more than one day)"><input type="date" value={form.lastDay} min={form.date.slice(0, 10) || undefined} onChange={set('lastDay')} className={INPUT} /></Field>
            <EventEndTimeField value={form.endTime} onChange={(endTime) => setForm({ ...form, endTime })} inputClassName={INPUT} labelClassName={LABEL} />
            <Field label="Duration" wide><input value={form.duration} onChange={set('duration')} placeholder="e.g. 2 hours" className={INPUT} /></Field>
            <Field label="Venue" wide><input value={form.location} onChange={set('location')} className={INPUT} /></Field>
            <div>
              <Field label="Registration fee"><input value={form.fee} onChange={set('fee')} placeholder="e.g. Free / ₹100 / ₹50 per team" className={INPUT} /></Field>
              <p className="mt-1 text-xs text-gray-600">{pay > 0 ? `People pay ₹${pay} when they register.` : 'People register for free.'}</p>
            </div>
            <Field label="Budget (₹)"><input inputMode="decimal" value={form.budget} onChange={set('budget')} className={INPUT} /></Field>
            <Field label="Prize"><input value={form.prize} onChange={set('prize')} placeholder="Leave empty if there is no prize" className={INPUT} /></Field>
            <Field label="Expected participants"><input inputMode="numeric" value={form.expected} onChange={set('expected')} className={INPUT} /></Field>
            <Field label="Guest speaker"><input value={form.guest} onChange={set('guest')} className={INPUT} /></Field>
            <Field label="Wing">
              <select value={form.committeeId} onChange={set('committeeId')} className={INPUT}>
                {!form.committeeId && <option value="">No wing</option>}
                {wings.map((wing) => <option key={wing.id} value={wing.id}>{wing.name}</option>)}
              </select>
            </Field>
            <Field label="Status" wide>
              <select value={form.status} onChange={set('status')} className={INPUT}>
                {!STATUSES.some(([value]) => value === event?.status) && <option value={event?.status}>{String(event?.status).replace(/_/g, ' ')}</option>}
                {STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
          </div>
        )}
        <div className="flex gap-3 border-t border-gray-300/40 px-5 py-4">
          <button type="submit" disabled={!form || saving} className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
            <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={onClose} disabled={saving} className="flex-1 rounded-lg bg-gray-200 px-4 py-2.5 font-semibold text-gray-900 hover:bg-gray-300 disabled:opacity-50">Cancel</button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
