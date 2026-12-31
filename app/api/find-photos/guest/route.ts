import { createHmac, randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { unitFace } from '@/lib/face-match';
import { photoDriveReady, photoIndex } from '@/lib/photo-drive';
import { guestPhotos, readCode } from '@/lib/photo-links';
import { photoResults } from '@/lib/photo-results';
import { tryCreateAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const COOKIE = 'photo_guest';
const say = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

/** Search for guests with an event code. With only a code it answers which event that is. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const code = readCode(body?.code);
  if (!code) return say('This code is not right. It has 8 letters and numbers.', 400);
  const face = body?.face === undefined ? null : unitFace(body.face);
  if (body?.face !== undefined && !face) return say('No face was sent', 400);
  if (face && body.own !== true) return say('Please confirm that you are searching for yourself', 400);

  const admin = tryCreateAdminClient();
  if (!admin || !photoDriveReady()) return say('The photo search is not ready yet', 503);

  const known = request.cookies.get(COOKIE)?.value;
  const visitor = known && /^[\w-]{36}$/.test(known) ? known : randomUUID();
  const scramble = (value: string) => createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY!).update(`photo-guest ${value}`).digest('base64url');
  const network = request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const { data, error } = await admin.rpc('open_photo_search_link', {
    p_code: code,
    p_visitor: face ? scramble(visitor) : null,
    p_network: face ? scramble(network) : null,
  });
  if (error) {
    console.error('[find-photos] link:', error.message);
    return say('The photo search is not ready yet', 503);
  }
  const link = data as { status: 'open' | 'closed' | 'busy'; folder?: string };
  if (link.status === 'busy') return say('Too many searches. Please try again in an hour.', 429);
  if (link.status !== 'open' || !link.folder) return say('This code does not work, or it has ended. Ask the organisers for a new one.', 404);
  const event = link.folder.split(' / ').pop();
  if (!face) return NextResponse.json({ event }, { headers: { 'Cache-Control': 'no-store' } });

  try {
    const photos = guestPhotos(await photoIndex(), link.folder);
    // Guests only get the sure matches: the others can be somebody else. The folder names stay inside the chapter.
    const results = photoResults(photos, face).filter((photo) => photo.sure).map((photo) => ({ ...photo, folder: '' }));
    const response = NextResponse.json({ event, searched: photos.length, results }, { headers: { 'Cache-Control': 'no-store' } });
    response.cookies.set(COOKIE, visitor, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/api/find-photos', maxAge: 60 * 60 * 24 });
    return response;
  } catch (failure) {
    console.error('[find-photos] guest:', failure instanceof Error ? failure.message : failure);
    return say('The photos could not be read. Please try again in a few minutes.', 502);
  }
}
