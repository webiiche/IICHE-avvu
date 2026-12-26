import { NextResponse } from 'next/server';
import { tryCreateAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

/**
 * Wing names and scores, without any member. Kept by the host for ten minutes and shared by everyone,
 * so the database is asked at most about once in ten minutes however many people open the dashboard.
 */
export async function GET() {
  const admin = tryCreateAdminClient();
  const { data, error } = admin ? await admin.rpc('wing_leaderboard') : { data: null, error: null };
  if (error || !Array.isArray(data)) {
    if (error) console.error('[games] leaderboard failed:', error.message);
    // Also kept for a minute, so a problem does not send every visitor to the database.
    return NextResponse.json({ wings: null }, { headers: { 'Cache-Control': 'public, s-maxage=60' } });
  }
  return NextResponse.json({ wings: data }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=600' } });
}
