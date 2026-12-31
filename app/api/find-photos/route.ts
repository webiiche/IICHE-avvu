import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isDemoEmail } from '@/lib/demo';
import { isPortalAdmin } from '@/lib/permissions';
import { SURE_MATCH, findMatches, unitFace } from '@/lib/face-match';
import { photoDriveReady, photoIndex, photoLink } from '@/lib/photo-drive';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Photos of the person whose face numbers are sent. The selfie itself never leaves the phone, and nothing is stored. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const { data: profile } = await supabase
    .from('profiles')
    .select('approved, is_active, is_admin, role, hiring_portal_only')
    .eq('id', user.id)
    .maybeSingle();
  const member = !isDemoEmail(user.email) && profile && !profile.hiring_portal_only && profile.is_active !== false
    && (profile.approved === true || isPortalAdmin(profile));
  if (!member) return NextResponse.json({ error: 'Only chapter members can search the photos' }, { status: 403 });

  const body = await request.json().catch(() => null);
  const face = unitFace(body?.face);
  if (!face) return NextResponse.json({ error: 'No face was sent' }, { status: 400 });
  if (!photoDriveReady()) return NextResponse.json({ error: 'The photo folder is not linked yet' }, { status: 503 });

  try {
    const photos = await photoIndex();
    const results = findMatches(photos, face).map(({ photo, score }) => {
      const copyName = `${photo.name.replace(/\.[^.]+$/, '')}.jpg`;
      return {
        id: photo.id,
        name: photo.name,
        folder: photo.folder,
        sure: score >= SURE_MATCH,
        thumb: photoLink(photo.thumb),
        view: photoLink(photo.web),
        copy: photoLink(photo.web, copyName),
        original: photoLink(photo.id, photo.name),
      };
    });
    return NextResponse.json({ searched: photos.length, results }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[find-photos]', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'The photos in Google Drive could not be read. Please try again in a few minutes.' }, { status: 502 });
  }
}
