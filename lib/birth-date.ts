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

export type BirthdayMember = { id: string; name: string };

/**
 * Every date of birth whose birthday is today in IST, one per year since 1900.
 * People born on 29 February are wished on 28 February in other years.
 */
export function birthDatesForToday(now: Date = new Date()): string[] {
  const today = latestBirthDate(now);
  const thisYear = Number(today.slice(0, 4));
  const days = [today.slice(5)];
  if (days[0] === '02-28' && !parsePortalDate(`${thisYear}-02-29`)) days.push('02-29');

  const dates: string[] = [];
  for (let year = Number(EARLIEST_BIRTH_DATE.slice(0, 4)); year < thisYear; year += 1) {
    for (const day of days) {
      const date = `${year}-${day}`;
      if (parsePortalDate(date)) dates.push(date);
    }
  }
  return dates;
}

const BIRTHDAYS_KEY = 'portal-birthdays';
const BIRTHDAYS_FRESH_MS = 30 * 60_000;

/** Approved members with a birthday today. Asked again after half an hour, not each time the home page opens. */
export async function loadBirthdaysToday(supabase: SupabaseClient): Promise<BirthdayMember[]> {
  const day = latestBirthDate();
  try {
    const kept = JSON.parse(sessionStorage.getItem(BIRTHDAYS_KEY) || 'null');
    if (kept?.day === day && Date.now() - kept.at < BIRTHDAYS_FRESH_MS) return kept.members;
  } catch {}
  const members = await fetchBirthdaysToday(supabase);
  if (!members) return [];
  try {
    sessionStorage.setItem(BIRTHDAYS_KEY, JSON.stringify({ day, at: Date.now(), members }));
  } catch {}
  return members;
}

/** The birth date itself is not fetched. Null: it failed. */
async function fetchBirthdaysToday(supabase: SupabaseClient): Promise<BirthdayMember[] | null> {
  const { data, error } = await supabase
    .from('member_birth_dates')
    .select('user_id, member:profiles(name, approved, role)')
    .in('date_of_birth', birthDatesForToday());
  if (error) {
    console.error('Birthday load error:', error);
    return null;
  }
  type Member = { name?: string | null; approved?: boolean | null; role?: string | null };
  return ((data || []) as { user_id: string; member: Member | Member[] | null }[])
    .map((row) => ({ id: row.user_id, member: Array.isArray(row.member) ? row.member[0] : row.member }))
    .filter(({ member }) => !!member?.name?.trim() && (member.approved === true || member.role === 'super_admin'))
    .map(({ id, member }) => ({ id, name: member!.name!.trim() }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
