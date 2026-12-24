import { describe, expect, it } from 'vitest';
import { parseFee, replaceFeeText, saveFormFee } from '@/lib/registration-fee';

function fakeDb(form: any, event: any, eventAllowed = true) {
  const rows: any = { forms: form, events: event };
  return {
    rows,
    rpc: async () => {
      const fromEvent = Number((String(rows.events?.registration_fee || '').match(/[0-9]+(\.[0-9]+)?/) || [0])[0]);
      return { data: ((rows.forms.form_type === 'event_registration' && fromEvent) || rows.forms.settings?.fee_inr || 0) * 100, error: null };
    },
    from: (t: string) => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: rows[t], error: null }), maybeSingle: async () => ({ data: rows[t], error: null }) }) }),
      update: (v: any) => ({
        eq: () => {
          if (t !== 'events' || eventAllowed) Object.assign(rows[t], v);
          const result: any = { error: null };
          result.select = async () => ({ data: [{ id: 1 }], error: null });
          return result;
        },
      }),
    }),
  } as any;
}

describe('registration fee', () => {
  it('reads what an admin types', () => {
    expect(['', '0', '50', '49.5', '0.5', '-3', 'abc'].map(parseFee)).toEqual([0, 0, 50, 49.5, null, null, null]);
  });
  it('keeps the rest of the event fee text', () => expect(replaceFeeText('₹630 per team', 700)).toBe('₹700 per team'));
  it('changes a normal form and keeps its other settings', async () => {
    const db = fakeDb({ form_type: 'normal', settings: { banner_url: 'x', fee_inr: 10 } }, null);
    await saveFormFee(db, 'f', 50);
    expect(db.rows.forms.settings).toEqual({ banner_url: 'x', fee_inr: 50 });
  });
  it('also changes the event fee, which is the one people pay', async () => {
    const db = fakeDb({ form_type: 'event_registration', event_id: 'e', settings: null }, { registration_fee: '₹630 per team' });
    await saveFormFee(db, 'f', 700);
    expect(db.rows.events.registration_fee).toBe('₹700 per team');
    await saveFormFee(db, 'f', 0);
    expect(await db.rpc()).toMatchObject({ data: 0 });
  });
  it('reports when the fee did not really change', async () => {
    const db = fakeDb({ form_type: 'event_registration', event_id: 'e', settings: {} }, { registration_fee: '630' }, false);
    await expect(saveFormFee(db, 'f', 700)).rejects.toThrow('not changed');
  });
});
