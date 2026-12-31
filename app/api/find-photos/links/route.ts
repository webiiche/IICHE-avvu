import { randomInt } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { rejectDemoUser } from '@/lib/demo-guard';
import { photoDriveReady, photoIndex } from '@/lib/photo-drive';
import { CODE_LENGTH, CODE_LETTERS, guestFolders } from '@/lib/photo-links';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const FIELDS = 'id, code, folder, ends_on, active, created_at';

/** Admins and the Multimedia wing. The database checks the same again for every link. */
async function manager() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { denied: NextResponse.json({ error: 'Sign in first' }, { status: 401 }) };
  const demo = rejectDemoUser(user);
  if (demo) return { denied: demo };
  const { data: allowed } = await supabase.rpc('can_manage_homepage_slides');
  if (allowed !== true) return { denied: NextResponse.json({ error: 'Only admins and the Multimedia wing can make guest links' }, { status: 403 }) };
  return { supabase };
}

async function folders() {
  if (!photoDriveReady()) return { open: [], closed: [], problem: 'The photo folder is not linked yet' };
  try {
    return { ...guestFolders(await photoIndex()), problem: '' };
  } catch (error) {
    console.error('[find-photos] folders:', error instanceof Error ? error.message : error);
    return { open: [], closed: [], problem: 'The photos in Google Drive could not be read' };
  }
}

export async function GET() {
  const { supabase, denied } = await manager();
  if (denied) return denied;
  const [found, { data, error }] = await Promise.all([folders(), supabase.from('photo_search_links').select(FIELDS).order('created_at', { ascending: false })]);
  if (error) return NextResponse.json({ error: 'Guest links are not set up. Run migration 360 in Supabase.' }, { status: 503 });
  return NextResponse.json({ ...found, links: data }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const { supabase, denied } = await manager();
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const { open } = await folders();
  if (!open.some((item) => item.folder === body?.folder)) return NextResponse.json({ error: 'Choose a folder from the list' }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.ends_on ?? '')) return NextResponse.json({ error: 'Choose the last day' }, { status: 400 });
  const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
  const { data, error } = await supabase.from('photo_search_links').insert({ code, folder: body.folder, ends_on: body.ends_on }).select(FIELDS).single();
  if (error) {
    console.error('[find-photos] new link:', error.message);
    return NextResponse.json({ error: error.code === '23514' ? 'The last day can be at most 90 days from now' : 'The link could not be made' }, { status: 400 });
  }
  return NextResponse.json({ link: data });
}

export async function PATCH(request: NextRequest) {
  const { supabase, denied } = await manager();
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== 'string' || typeof body.active !== 'boolean') return NextResponse.json({ error: 'Not a link' }, { status: 400 });
  const { data, error } = await supabase.from('photo_search_links').update({ active: body.active }).eq('id', body.id).select(FIELDS).maybeSingle();
  if (error || !data) return NextResponse.json({ error: 'The link could not be changed' }, { status: 400 });
  return NextResponse.json({ link: data });
}
