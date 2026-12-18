import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { withTimeout } from '@/lib/with-timeout';

const GATE_COOKIE = 'iiche_gate';
const GATE_MAX_AGE = 60 * 10;

/** Set middleware gate cookie so the first /dashboard hit can skip the profile round-trip. */
export async function POST() {
  const supabase = await createClient();
  const sessionRes = await withTimeout(supabase.auth.getSession(), 2500);
  const user = sessionRes?.data?.session?.user ?? null;
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(GATE_COOKIE, user.id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: GATE_MAX_AGE,
  });
  return res;
}
