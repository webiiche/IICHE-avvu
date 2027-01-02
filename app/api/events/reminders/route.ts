import { NextResponse } from 'next/server';
import { sendDueEventReminders } from '@/lib/event-reminders';
import { tryCreateAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * Called by the portal while someone has it open, and by Vercel once a day (vercel.json).
 * It takes no input and each reminder is sent once, so it does not matter who calls it or how often.
 * Everyone shares one answer for four minutes, so many open portals still ask the database only once.
 */
export async function GET() {
  // A local copy or a preview uses the real members, so it must never send anything.
  if (process.env.VERCEL_ENV !== 'production' && process.env.EVENT_REMINDERS !== 'on') return NextResponse.json({ ok: true, off: true });
  const headers = { 'Cache-Control': 'public, max-age=0, s-maxage=240' };
  const db = tryCreateAdminClient();
  if (!db) return NextResponse.json({ ok: false }, { status: 503, headers });
  try {
    await sendDueEventReminders(db);
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    console.error('[event-reminders]', error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
