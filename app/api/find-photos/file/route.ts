import { NextRequest, NextResponse } from 'next/server';
import { checkPhotoLink, openDriveFile } from '@/lib/photo-drive';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Passes one photo on from Google Drive. Only links made by a search work, so the Drive folder can stay private. */
export async function GET(request: NextRequest) {
  const link = checkPhotoLink(request.nextUrl.searchParams);
  if (!link) return NextResponse.json({ error: 'This link has expired. Please search again.' }, { status: 403 });
  try {
    const file = await openDriveFile(link.id);
    const headers = new Headers({
      // Without a name it is always one of the small JPG copies.
      'Content-Type': link.name ? 'application/octet-stream' : 'image/jpeg',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': link.name ? 'private, no-store' : 'private, max-age=7200',
    });
    if (link.name) headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(link.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`);
    const size = file.headers.get('content-length');
    if (size && !file.headers.get('content-encoding')) headers.set('Content-Length', size);
    return new NextResponse(file.body, { headers });
  } catch (error) {
    console.error('[find-photos] file:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'The photo could not be read from Google Drive' }, { status: 502 });
  }
}
