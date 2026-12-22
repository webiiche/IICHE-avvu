import { createClient } from '@/lib/supabase/client';

export type PortalShell = {
  profile: Record<string, any> | null;
  memberships: { committee_id: string; position: string | null }[];
  can_access_hiring: boolean;
  can_post_notice: boolean;
  logo_url: string | null;
  notifications: any[];
  live_events: any[];
};

const FRESH_MS = 60_000;

let cached: { userId: string; at: number; result: Promise<PortalShell | null> } | null = null;

async function fetchShell(userId: string): Promise<PortalShell | null> {
  const supabase = createClient();
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await supabase.rpc('portal_shell', {}, { get: true });
    if (!error && data) return data as PortalShell;
    if (!error) break;
    // Spread retries out so members signing in together do not all retry at once.
    if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 2000));
  }
  // Demo mode returns nothing from functions but may read its own profile and the logo.
  const [{ data: profile }, { data: logo }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('logo_settings').select('logo_url').eq('is_active', true).order('uploaded_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!profile) return null;
  return {
    profile,
    memberships: [],
    can_access_hiring: false,
    can_post_notice: false,
    logo_url: logo?.logo_url ?? null,
    notifications: [],
    live_events: [],
  };
}

/**
 * Sidebar, header, pop-ups and notification bell all read this one shared request
 * instead of each asking the database for the signed-in member.
 */
export async function loadPortalShell(): Promise<PortalShell | null> {
  const { data: { user } } = await createClient().auth.getUser();
  if (!user) return null;
  if (cached && cached.userId === user.id && Date.now() - cached.at < FRESH_MS) return cached.result;
  const entry = { userId: user.id, at: Date.now(), result: fetchShell(user.id) };
  cached = entry;
  const forget = () => { if (cached === entry) cached = null; };
  entry.result.then((shell) => { if (!shell) forget(); }, forget);
  return entry.result;
}

/** Call after changing the signed-in member's own data. */
export function clearPortalShell() {
  cached = null;
}
