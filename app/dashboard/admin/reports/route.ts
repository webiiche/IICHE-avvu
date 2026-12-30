import { NextResponse } from 'next/server';
import { requirePortalAdmin } from '@/lib/require-admin';
import { readSportsBundle } from '@/lib/event-reports/data';
import { kickoffReport, type KickoffBundle } from '@/lib/event-reports/kickoff';
import { smashoffReport, type SmashoffBundle } from '@/lib/event-reports/smashoff';
import { REPORTS, reportPage, type ReportParts } from '@/lib/event-reports/page';

export const dynamic = 'force-dynamic';

/** Kick Off and Smash Off event reports, made from the results on their website. Portal admins only. */
export async function GET(request: Request) {
  const denied = await requirePortalAdmin();
  if (denied) return NextResponse.redirect(new URL(denied.status === 401 ? '/login' : '/dashboard', request.url));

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
