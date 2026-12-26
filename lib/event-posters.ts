import type { SupabaseClient } from '@supabase/supabase-js';
import { findCommitteeIdByName, indexPortalDocument } from '@/lib/portal-document-index';
import { notifyPresidentAndVicePresident } from '@/lib/wing-duties';

/**
 * An event can have many posters. They are all kept, in order, in the text column events.poster_url,
 * as "first.jpg#second.jpg#third.jpg". In a web address everything after "#" is ignored, so anything
 * that knows only one poster (the Kick Off site, the documents sync in the database) shows the first.
 */
const BUCKET = 'event-documents';

export const POSTER_SENT_FOR_APPROVAL = {
  poster_status: 'pending_president_approval',
  poster_faculty_notes: null,
  poster_faculty_reviewed_at: null,
  poster_faculty_reviewed_by: null,
};

export function posterPaths(value: string | null | undefined): string[] {
  return String(value ?? '').split('#').map((path) => path.trim()).filter(Boolean);
}

export function packPosters(paths: string[]): string | null {
  return [...new Set(paths)].join('#') || null;
}

export function posterUrls(supabase: SupabaseClient, value: string | null | undefined): string[] {
  return posterPaths(value).map((path) => (/^https?:/i.test(path) ? path : supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl));
}

/**
 * What to save when someone made `edited` out of `before`, while the event may have changed to `now`:
 * posters that others added stay, and posters that others removed do not come back.
 */
export function mergePosters(before: string[], edited: string[], now: string[]): string[] {
  return [
    ...edited.filter((path) => now.includes(path) || !before.includes(path)),
    ...now.filter((path) => !before.includes(path) && !edited.includes(path)),
  ];
}

type PosterEvent = { id: string; title: string };

/** Uploads the new pictures and saves the posters in the given order. Then they wait for approval again. */
export async function savePosters(supabase: SupabaseClient, event: PosterEvent, before: string[], edited: (string | File)[]): Promise<string[]> {
  const stamp = Date.now();
  const paths = await Promise.all(
    edited.map(async (item, i) => {
      if (typeof item === 'string') return item;
      const ext = item.name.match(/\.([a-z0-9]+)$/i)?.[1] ?? 'jpg';
      const path = `event-posters/${event.id}-${stamp}-${i + 1}.${ext}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, item);
      if (error) throw new Error(`${item.name} could not be uploaded: ${error.message}`);
      return path;
    }),
  );

  const { data: current, error: readError } = await supabase.from('events').select('poster_url, committee_id').eq('id', event.id).single();
  if (readError) throw readError;
  const posters = mergePosters(before, paths, posterPaths(current.poster_url));
  const { data: saved, error } = await supabase
    .from('events')
    .update({ poster_url: packPosters(posters), ...POSTER_SENT_FOR_APPROVAL, ...(posters.length ? {} : { poster_status: null }) })
    .eq('id', event.id)
    .select('id');
  if (error) throw error;
  if (!saved?.length) throw new Error('You are not allowed to change the posters of this event');

  if (posters.length) {
    await notifyPresidentAndVicePresident(supabase, {
      type: 'poster_approval',
      title: posters.length > 1 ? 'Posters waiting for approval' : 'Poster waiting for approval',
      message: `Multimedia uploaded ${posters.length > 1 ? `${posters.length} posters` : 'a poster'} for "${event.title}". Either the president or the vice president can approve ${posters.length > 1 ? 'them' : 'it'}.`,
      link: `/dashboard/event-detail/${event.id}`,
      related_id: event.id,
    });
  }
  void listInDocuments(supabase, event, posters, current.committee_id);
  return posters;
}

/** The documents page has one entry for each poster. Entries of removed posters are taken out. */
async function listInDocuments(supabase: SupabaseClient, event: PosterEvent, posters: string[], committeeId: string | null) {
  const { data: { user } } = await supabase.auth.getUser();
  const multimedia = (await findCommitteeIdByName(supabase, 'multimedia')) || (await findCommitteeIdByName(supabase, 'graphics'));
  const key = (i: number) => (i === 0 ? `poster:${event.id}` : `poster:${event.id}:${i + 1}`);
  await Promise.all(
    posters.map((path, i) =>
      indexPortalDocument(supabase, {
        title: posters.length > 1 ? `Poster ${i + 1}: ${event.title}` : `Poster: ${event.title}`,
        fileUrl: path,
        sourceKey: key(i),
        documentType: 'other',
        committeeId: multimedia || committeeId,
        eventId: event.id,
        uploadedBy: user?.id,
        metadata: { kind: 'poster', event_title: event.title },
      }),
    ),
  );
  const { data: listed } = await supabase.from('documents').select('id, source_key').eq('event_id', event.id).like('source_key', `poster:${event.id}%`);
  const kept = posters.map((_, i) => key(i));
  const gone = (listed ?? []).filter((row) => !kept.includes(row.source_key)).map((row) => row.id);
  if (gone.length) await supabase.from('documents').delete().in('id', gone);
}
