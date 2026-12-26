import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { loadDashboardEventProgress } from '@/lib/dashboard-event-progress';
import { withTimeout } from '@/lib/with-timeout';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = await createClient();

  const sessionRes = await withTimeout(supabase.auth.getSession(), 2500);
  let user = sessionRes?.data?.session?.user ?? null;
  if (!user) {
    const userRes = await withTimeout(supabase.auth.getUser(), 2500);
    user = userRes?.data?.user ?? null;
  }
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const events = await withTimeout(loadDashboardEventProgress(supabase), 8000);
  if (!events) {
    return NextResponse.json({ error: 'busy', events: [] }, { status: 503 });
  }

  // Six database requests: opening the home page again within a minute uses the same answer. It is kept only in the
  // member's own browser, for this sign-in.
  return NextResponse.json({ events }, { headers: { 'Cache-Control': 'private, max-age=60', Vary: 'Cookie' } });
}
