import { describe, expect, it } from 'vitest';
import { cleanFee, eventChanges, eventToForm, feeToPay, saveEventChanges } from '@/lib/event-edit';

const event = {
  id: 'e', title: 'Talk', description: 'About', date: '2027-02-01T04:30:00+00:00', event_date: '2027-02-01T04:30:00+00:00', end_date: null,
  location: 'Hall', budget: 500, registration_fee: '₹100', prize: null, event_duration: null, expected_participants: 40, guest_name: null, committee_id: 'w', status: 'active',
};
const edit = (over: object) => eventChanges(event, { ...eventToForm(event), ...over });

describe('editing an event', () => {
  it('changes nothing when nothing was edited', () => expect(edit({})).toEqual({ update: {} }));
  it('sends only what was edited', () => {
    expect(edit({ description: 'New text', budget: '1,500', fee: '₹1,000 per team', expected: '' })).toEqual({
      update: { description: 'New text', budget: 1500, registration_fee: '₹1000 per team', expected_participants: null },
    });
  });
  it('keeps both date columns the same, as the time that was typed', () => {
    const when = new Date('2027-02-03T15:00').toISOString();
    expect(edit({ date: '2027-02-03T15:00' })).toEqual({ update: { date: when, event_date: when } });
  });
  it('can empty the budget and refuses wrong values', () => {
    expect(edit({ budget: '' })).toEqual({ update: { budget: null } });
    for (const wrong of [{ title: ' ' }, { description: '' }, { date: '' }, { lastDay: '2027-01-01' }, { budget: 'abc' }, { expected: '2.5' }, { fee: '0.5' }]) {
      expect(edit(wrong)).toHaveProperty('error');
    }
  });
  it('reads the fee like the payment does', () => {
    expect(['', 'Free', '₹100', '₹1,000', '₹1,00,000', '₹49.50 per team'].map(feeToPay)).toEqual([0, 0, 100, 1000, 100000, 49.5]);
    expect(cleanFee('₹1,00,000, per team')).toBe('₹100000, per team');
  });
});

function fakeDb(formFee: number, allowed = true) {
  const rows: any = { events: { ...event, edit_history: [{ notes: 'old' }] }, forms: { id: 'f', event_id: 'e', form_type: 'event_registration', settings: { fee_inr: formFee, banner: 'x' } } };
  const from = (t: string) => {
    let change: any = null;
    const q: any = {
      select: () => q, eq: () => q, update: (v: any) => { change = v; return q; },
      single: async () => ({ data: rows[t], error: null }), maybeSingle: async () => ({ data: rows[t], error: null }),
      then: (done: any) => {
        if (change && !allowed) return done({ data: [], error: null });
        if (change) Object.assign(rows[t], change);
        return done({ data: [rows[t]], error: null });
      },
    };
    return q;
  };
  return { rows, from, auth: { getUser: async () => ({ data: { user: { id: 'admin' } } }) }, rpc: async () => ({ data: (feeToPay(rows.events.registration_fee ?? '') || rows.forms.settings.fee_inr || 0) * 100, error: null }) } as any;
}

describe('saving an event', () => {
  it('saves and adds to the edit history', async () => {
    const db = fakeDb(0);
    await saveEventChanges(db, event, { location: 'Block A' });
    expect(db.rows.events.location).toBe('Block A');
    expect(db.rows.events.edit_history).toHaveLength(2);
    expect(db.rows.events.edit_history[1]).toMatchObject({ edited_by: 'admin', changes: { location: { from: 'Hall', to: 'Block A' } } });
  });
  it('a free event stops charging on its registration form', async () => {
    const db = fakeDb(100);
    await saveEventChanges(db, event, { registration_fee: 'Free' });
    expect(db.rows.forms.settings).toEqual({ fee_inr: null, banner: 'x' });
  });
  it('leaves the form alone when the fee was not edited', async () => {
    const db = fakeDb(100);
    await saveEventChanges(db, event, { title: 'T' });
    expect(db.rows.forms.settings.fee_inr).toBe(100);
  });
  it('says so when the database did not save it', async () => {
    await expect(saveEventChanges(fakeDb(0, false), event, { title: 'T' })).rejects.toThrow('not saved');
  });
});

describe('the end time in the edit form', () => {
  it('adds, keeps and removes it', () => {
    expect(edit({ endTime: '23:45' })).toEqual({ update: { end_date: '2027-02-01T23:45:00+05:30' } });
    const timed = { ...event, end_date: '2027-02-01T18:15:00+00:00' };
    expect(eventToForm(timed)).toMatchObject({ endTime: '23:45', lastDay: '' });
    expect(eventChanges(timed, { ...eventToForm(timed), title: 'T' })).toEqual({ update: { title: 'T' } });
    expect(eventChanges(timed, { ...eventToForm(timed), endTime: '' })).toEqual({ update: { end_date: null } });
    expect(eventChanges(timed, { ...eventToForm(timed), date: '2027-02-04T10:00' })).toMatchObject({ update: { end_date: '2027-02-04T23:45:00+05:30' } });
  });
});
