import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Review notes by event id. The database only returns notes of the member's own wing, or all of them
 * to office bearers (migration 352).
 */
export async function loadReviewNotes(supabase: SupabaseClient, eventIds: string[]): Promise<Record<string, string>> {
  if (eventIds.length === 0) return {};
  const { data } = await supabase.from('event_review_notes').select('event_id, note').in('event_id', eventIds);
  return Object.fromEntries((data || []).map((row) => [row.event_id, row.note]));
}

/** Same people as can_see_event_review_note() in the database. */
export function canSeeReviewNote(
  event: { committee_id?: string | null; proposed_by?: string | null; created_by?: string | null; review_sent_by?: string | null },
  viewer: { id?: string | null; isOfficeBearer: boolean; committeeIds: string[] },
): boolean {
  if (viewer.isOfficeBearer) return true;
  if (event.committee_id && viewer.committeeIds.includes(event.committee_id)) return true;
  return !!viewer.id && [event.proposed_by, event.created_by, event.review_sent_by].includes(viewer.id);
}
