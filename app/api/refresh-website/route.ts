import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/** After a member's name or photo changes: the website pages that show members are made again on the next visit. */
export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { data: profile } = await supabase.from('profiles').select('approved').eq('id', user.id).maybeSingle();
  if (!profile?.approved) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  for (const page of ['/', '/people', '/about']) revalidatePath(page);
  return NextResponse.json({ ok: true });
}
