import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { tryCreateAdminClient } from '@/lib/supabase/admin';
import { dayKey, pointsFor, readResult } from '@/lib/game-points';
import { readLadder } from '@/lib/ladder-points';

export const dynamic = 'force-dynamic';

/** Adds a member's daily game to the wing leaderboard. The points are worked out here, not in the browser. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const result = readResult(body);
  const ladder = result ? null : readLadder(body);
  const scored = result ? pointsFor(result) : ladder && { game: 'ladder', points: ladder.points };
  if (!scored) return NextResponse.json({ error: 'Not a finished game' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });

  const admin = tryCreateAdminClient();
  if (!admin) return NextResponse.json({ error: 'Not available' }, { status: 503 });
  const { error } = await admin.rpc('record_game_points', {
    p_user: user.id,
    p_day: dayKey((result ?? ladder)!.day),
    p_game: scored.game,
    p_points: scored.points,
  });
  if (error) {
    console.error('[games] points not saved:', error.message);
    return NextResponse.json({ error: 'Not saved' }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
