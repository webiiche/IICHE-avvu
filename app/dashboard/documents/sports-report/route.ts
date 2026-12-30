import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isPortalAdmin } from '@/lib/permissions';
import { isDemoEmail } from '@/lib/demo';
import { readSportsBundle } from '@/lib/event-reports/data';
import { kickoffReport, type KickoffBundle } from '@/lib/event-reports/kickoff';
import { smashoffReport, type SmashoffBundle } from '@/lib/event-reports/smashoff';
import { REPORTS } from '@/lib/event-reports/list';
import { reportPage, type ReportParts } from '@/lib/event-reports/page';

export const dynamic = 'force-dynamic';

/** Kick Off and Smash Off event reports, made from the results on their website. Approved portal members only. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL('/login', request.url));
  const { data: profile } = await supabase
    .from('profiles')
    .select('approved, hiring_portal_only, is_admin, role')
    .eq('id', user.id)
    .maybeSingle();
  // The demo login is open to anyone, so it does not count as a member.
  const member = !isDemoEmail(user.email) && !profile?.hiring_portal_only && (profile?.approved === true || isPortalAdmin(profile));
  if (!member) return NextResponse.redirect(new URL('/dashboard', request.url));

  const id = new URL(request.url).searchParams.get('report');
  const report = REPORTS.find((r) => r.id === id) ?? REPORTS[0];
  let content: ReportParts | null = null;
  try {
    content = report.sport === 'Smash Off'
      ? smashoffReport(await readSportsBundle<SmashoffBundle>('get_smashoff_public_bundle'), report.full)
      : kickoffReport(await readSportsBundle<KickoffBundle>('get_kickoff_public_bundle'), report.full);
  } catch (error) {
    console.error('Event report:', error);
  }
  return new NextResponse(reportPage(report, content), {
    status: content ? 200 : 502,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store' },
  });
}
