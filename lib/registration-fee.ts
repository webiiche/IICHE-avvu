import type { SupabaseClient } from '@supabase/supabase-js';
import { blankFormPage } from '@/lib/form-pages';

type Db = SupabaseClient<any, any, any>;

/** "50" → 50. Empty means free. Null when it is not a usable fee. */
export function parseFee(text: string): number | null {
  const value = text.trim() === '' ? 0 : Number(text);
  if (!Number.isFinite(value) || value < 0 || (value > 0 && value < 1)) return null;
  return Math.round(value * 100) / 100;
}

/** The fee people really pay on this form, in rupees. */
export async function readFormFee(db: Db, formId: string): Promise<number> {
  const { data, error } = await db.rpc('form_fee_paise', { p_form_id: formId });
  if (error) throw new Error('The registration fee could not be loaded. Please try again.');
  return Number(data || 0) / 100;
}

/** Puts a new amount in "₹630 per team" and keeps the rest of the text. */
export function replaceFeeText(text: string, fee: number): string {
  return text.replace(/[0-9]+(?:\.[0-9]+)?/, String(fee));
}

/** Changes the fee of a form. When the form belongs to an event with its own fee, that one is used, so it changes too. */
export async function saveFormFee(db: Db, formId: string, fee: number): Promise<void> {
  const { data: form, error } = await db.from('forms').select('settings, form_type, event_id').eq('id', formId).single();
  if (error || !form) throw new Error('The registration form was not found.');

  const { data: saved, error: saveError } = await db
    .from('forms')
    .update({ settings: { ...((form.settings as object) || {}), fee_inr: fee > 0 ? fee : null } })
    .eq('id', formId)
    .select('id');
  if (saveError || !saved?.length) throw new Error(saveError?.message || 'The registration fee was not saved.');

  if (form.form_type === 'event_registration' && form.event_id) {
    const { data: event } = await db.from('events').select('registration_fee').eq('id', form.event_id).maybeSingle();
    const text = String(event?.registration_fee || '');
    if (/[0-9]/.test(text)) {
      const { error: eventError } = await db.from('events').update({ registration_fee: replaceFeeText(text, fee) }).eq('id', form.event_id);
      if (eventError) throw new Error(eventError.message);
    }
  }

  if ((await readFormFee(db, formId)) !== fee) throw new Error('The registration fee was not changed. Please try again.');
}

/** A ready registration form with a fee, for a tournament that has none yet. Returns its id. */
export async function createPlayerForm(db: Db, title: string, description: string | null, fee: number): Promise<string> {
  const { data: { user } } = await db.auth.getUser();
  if (!user) throw new Error('Please log in again.');
  const page = blankFormPage('Page 1');
  const questions: [string, string][] = [['Name', 'text'], ['Phone number', 'mobile'], ['Email', 'email'], ['Roll number', 'text'], ['Department', 'text']];
  const { data, error } = await db
    .from('forms')
    .insert({
      title,
      description,
      created_by: user.id,
      is_active: true,
      form_type: 'normal',
      event_id: null,
      fields: questions.map(([label, field_type], order_index) => ({
        id: crypto.randomUUID(), field_type, label, description: '', options: [], required: true, validation: {}, order_index, page_id: page.id,
      })),
      settings: { access_type: 'public', status: 'active', require_login: false, allow_multiple: false, fee_inr: fee, pages: [page] },
    })
    .select('id')
    .single();
  if (error || !data) throw new Error(error?.message || 'The registration form could not be made.');
  return data.id as string;
}
