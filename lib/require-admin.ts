import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isPortalAdmin } from '@/lib/permissions';
import { isDemoEmail } from '@/lib/demo';

/** Returns an error response unless the signed-in user is a portal admin, faculty when allowed, and not the demo account. */
export async function requirePortalAdmin(options?: { allowFaculty?: boolean }): Promise<NextResponse | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin, is_faculty, role')
    .eq('id', user.id)
    .maybeSingle();
  const allowed = isPortalAdmin(profile) || (options?.allowFaculty === true && profile?.is_faculty === true);
  if (!allowed || isDemoEmail(user.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  return null;
}
