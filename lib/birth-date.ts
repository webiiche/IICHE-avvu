import type { SupabaseClient } from '@supabase/supabase-js';
import { istDayKey, parsePortalDate } from '@/lib/portal-date';

export const EARLIEST_BIRTH_DATE = '1900-01-01';

/** Today in IST, the latest date of birth allowed. */
export function latestBirthDate(now: Date = new Date()): string {
  return istDayKey(now);
}

/** Reason a YYYY-MM-DD date of birth cannot be saved, or null. Empty is allowed. */
export function birthDateError(value: string, now: Date = new Date()): string | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !parsePortalDate(value)) return 'Enter a valid date of birth';
  if (value < EARLIEST_BIRTH_DATE) return 'Check the year in the date of birth';
  if (value > latestBirthDate(now)) return 'Date of birth cannot be in the future';
  return null;
}

/** Saves a member's date of birth. An empty value removes it. */
export async function saveBirthDate(supabase: SupabaseClient, userId: string, value: string): Promise<void> {
  const table = supabase.from('member_birth_dates');
  const { error } = value
    ? await table.upsert({ user_id: userId, date_of_birth: value })
    : await table.delete().eq('user_id', userId);
  if (error) throw error;
}
