import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import nextDynamic from 'next/dynamic';
import { Crown, Send, ClipboardList, CalendarPlus } from 'lucide-react';
import { formatExecutiveRole } from '@/lib/ec-election';
import { chapterHeaderName, portalRoleBadges } from '@/lib/chapter';
import { isCurrentOfficePost } from '@/lib/user-approval';
import { isPresidentOrVicePresident } from '@/lib/event-logistics';
import LeaderApprovals from '@/components/dashboard/LeaderApprovals';
import DashboardNav from '@/components/dashboard/DashboardNav';
import AnimatedSection from '@/components/dashboard/AnimatedSection';
import AnimatedCommitteeCard from '@/components/dashboard/AnimatedCommitteeCard';
import PortalLoadingScreen from '@/components/PortalLoadingScreen';
import DashboardHero from '@/components/react-bits/DashboardHero';
import GradientMesh from '@/components/react-bits/GradientMesh';
import DashboardEventProgressLoader from '@/components/dashboard/DashboardEventProgressLoader';
import DashboardBusyRetry from '@/components/dashboard/DashboardBusyRetry';
import ChemWordCard from '@/components/dashboard/ChemWordCard';
import DailyFact from '@/components/dashboard/DailyFact';
import WingLeaderboard from '@/components/dashboard/WingLeaderboard';
import { quizDay } from '@/lib/cheme-quiz';
import { greeting } from '@/lib/greeting';
import { festivalOn } from '@/lib/festivals';
import { istDayKey } from '@/lib/portal-date';
import FestivalBanner from '@/components/dashboard/FestivalBanner';
import DailyQuestion from '@/components/dashboard/DailyQuestion';

const ChapterCalendar = nextDynamic(() => import('@/components/dashboard/ChapterCalendar'), {
  loading: () => <div className="h-64 animate-pulse rounded-2xl bg-white/40" />,
});

const NoticeBoard = nextDynamic(() => import('@/components/dashboard/NoticeBoard'), {
  loading: () => <div className="h-64 animate-pulse rounded-2xl bg-white/40" />,
});

const FacultyApprovals = nextDynamic(() => import('@/components/dashboard/FacultyApprovals'), {
  loading: () => <PortalLoadingScreen fullPage={false} message="Loading approvals…" variant="home" />,
});

export const dynamic = 'force-dynamic';

const OFFICE_BEARERS_COMMITTEE_ID = '00000000-0000-0000-0000-000000000001';

function membershipCommitteeName(membership: {
  committees?: { name?: string | null } | { name?: string | null }[] | null;
}): string {
  const committee = membership.committees;
  const name = Array.isArray(committee) ? committee[0]?.name : committee?.name;
  return String(name || '').trim();
}

export default async function DashboardPage() {
  const supabase = await createClient();

  // The middleware refreshed this session, and the database checks its signature on every query.
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) redirect('/login');

  let { data: home, error } = await supabase.rpc('portal_home', {}, { get: true });
  // No code means the request never reached the database, so try once more.
  if (error && !error.code) ({ data: home, error } = await supabase.rpc('portal_home', {}, { get: true }));
  if (error) {
    // PGRST301/303: the sign-in has expired or is not valid.
    if (['PGRST301', 'PGRST303'].includes(error.code)) redirect('/login');
    console.error('[dashboard] portal_home failed:', error.message);
    return <DashboardBusyRetry />;
  }
  // Demo mode gets nothing from functions, only its own profile.
  const profile = home
    ? home.profile
    : (await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle()).data;
  if (!profile) {
    await supabase.auth.signOut();
    redirect('/');
  }
  // The middleware leaves these two checks to this page.
  if (profile.hiring_portal_only) redirect('/hiring/portal');
  if (profile.role !== 'super_admin' && profile.approved !== true) redirect('/account-pending');

  const userMemberships: any[] = home?.memberships ?? [];
  const wingMemberships = userMemberships.filter(
    (m) => m.committee_id !== OFFICE_BEARERS_COMMITTEE_ID && Boolean(membershipCommitteeName(m)),
  );
  const committees: any[] = home?.committees ?? [];
  const openProposalCount: number = home?.open_proposals ?? 0;
  const pendingTaskCount: number = home?.pending_tasks ?? 0;
  const isExecutive = profile.executive_role !== null;
  const isFaculty = profile.is_faculty === true;
  // The president and vice president have a home of their own, with their approvals first.
  const isLeader = isPresidentOrVicePresident(profile.executive_role);
  const pendingApprovalCount: number =
    (home?.head_approvals ?? 0) +
    (isExecutive ? home?.office_approvals ?? 0 : 0) +
    (isFaculty ? home?.faculty_approvals ?? 0 : 0);

  const committeeNames = [...new Set(wingMemberships.map((membership: any) => membershipCommitteeName(membership)))];
  const hasOpenProposals = openProposalCount > 0;
  const hasPendingTasks = pendingTaskCount > 0;
  const profileName = String((profile as any).name ?? '').trim();
  const { hello, line } = greeting();
  const festival = festivalOn(istDayKey(new Date()));
  const greetingFirst = profileName.split(/\s+/).filter(Boolean)[0] || 'there';

  return (
    <div className={`min-h-screen bg-mesh relative ${isLeader ? 'leader-home' : ''}`}>
      <GradientMesh className="opacity-30" fade="none" />
      <DashboardNav
        userName={profileName || 'Member'}
        roleBadges={portalRoleBadges(profile as any)}
        society={(profile as any).society}
      />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 relative z-10 w-full min-w-0">
        {festival && <FestivalBanner festival={festival} />}
        <AnimatedSection delay={0.05}>
          <DashboardHero
            firstName={greetingFirst}
            hello={hello}
            roleLine={festival ? null : line}
            welcome={isLeader ? `${formatExecutiveRole(profile.executive_role)}'s desk` : committeeNames.length > 0 ? `Welcome to ${committeeNames.join(' · ')}` : 'Welcome to your dashboard'}
            actions={
              <>
                <Link href="/dashboard/proposals" className={`relative premium-panel rounded-2xl px-3 py-2 hover:shadow-xl transition-all border h-full ${hasOpenProposals ? 'border-indigo-400' : 'border-transparent hover:border-indigo-200'}`}>
                  {hasOpenProposals && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-indigo-500" />
                    </span>
                  )}
                  <span className="flex flex-col items-center gap-1.5 text-center sm:flex-row sm:gap-2 sm:text-left">
                    <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md shadow-indigo-500/20">
                      <Send className="w-4 h-4 text-white" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-gray-900">Proposals</span>
                      <span className="block text-[11px] leading-tight text-gray-500">
                        {pendingApprovalCount > 0 ? `${pendingApprovalCount} waiting` : 'Review and approve'}
                      </span>
                    </span>
                  </span>
                </Link>
                <Link href="/dashboard/tasks" className={`relative premium-panel rounded-2xl px-3 py-2 hover:shadow-xl transition-all border h-full ${hasPendingTasks ? 'border-orange-400' : 'border-transparent hover:border-orange-200'}`}>
                  {hasPendingTasks && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-orange-500" />
                    </span>
                  )}
                  <span className="flex flex-col items-center gap-1.5 text-center sm:flex-row sm:gap-2 sm:text-left">
                    <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center shadow-md shadow-orange-500/20">
                      <ClipboardList className="w-4 h-4 text-white" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-gray-900">Tasks</span>
                      <span className="block text-[11px] leading-tight text-gray-500">
                        {hasPendingTasks ? `${pendingTaskCount} for your wing` : 'Your wing tasks'}
                      </span>
                    </span>
                  </span>
                </Link>
                <Link href="/dashboard/propose-event" className="premium-panel rounded-2xl px-3 py-2 hover:shadow-xl transition-all border border-transparent hover:border-purple-200 h-full">
                  <span className="flex flex-col items-center gap-1.5 text-center sm:flex-row sm:gap-2 sm:text-left">
                    <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-fuchsia-600 flex items-center justify-center shadow-md shadow-purple-500/20">
                      <CalendarPlus className="w-4 h-4 text-white" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-gray-900">Propose</span>
                      <span className="block text-[11px] leading-tight text-gray-500">New event</span>
                    </span>
                  </span>
                </Link>
              </>
            }
          >
            {isExecutive && isCurrentOfficePost((profile as any).executive_role) && (
              <div className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-400 to-orange-500 text-white px-3 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-lg shadow-amber-500/20 text-xs sm:text-sm max-w-full">
                <Crown className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="font-bold">
                  {chapterHeaderName((profile as any).society)} · {formatExecutiveRole((profile as any).executive_role)}
                </span>
              </div>
            )}
          </DashboardHero>
        </AnimatedSection>

        {isLeader && (
          <LeaderApprovals
            profile={{ id: profile.id, executive_role: profile.executive_role, is_admin: profile.is_admin, role: profile.role }}
          />
        )}

        <AnimatedSection delay={0.1}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 mb-6 sm:mb-8 items-start w-full min-w-0">
            <section className="min-w-0 w-full space-y-3">
              <h3 className="text-xl sm:text-2xl font-bold dashboard-section-title">Calendar</h3>
              <ChapterCalendar embedded initial={{ events: home?.calendar_events ?? [], meetings: home?.calendar_meetings ?? [] }} />
            </section>
            <section className="min-w-0 w-full space-y-3">
              <h3 className="text-xl sm:text-2xl font-bold dashboard-section-title">Notice board</h3>
              <NoticeBoard embedded hideApprovals={isLeader} initialNotices={home?.notices ?? []} />
            </section>
          </div>
        </AnimatedSection>

        <div className="mb-6 grid items-start gap-4 sm:mb-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6">
          <div className="min-w-0 space-y-4 lg:space-y-6">
            <DailyQuestion />
            <DailyFact day={quizDay()} />
          </div>
          <div className="min-w-0 space-y-4 lg:space-y-6">
            <ChemWordCard />
            <WingLeaderboard />
          </div>
        </div>

        <DashboardEventProgressLoader />

        {isFaculty && (
          <AnimatedSection delay={0.45}>
            <div className="mb-8">
              <FacultyApprovals />
            </div>
          </AnimatedSection>
        )}

        <AnimatedSection delay={0.6}>
          <div className="mt-6 sm:mt-8">
            <h3 className="text-xl sm:text-2xl font-bold dashboard-section-title mb-3 sm:mb-4">Wings</h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              {committees?.map((committee: any, index: number) => (
                <AnimatedCommitteeCard key={committee.id} committee={committee} index={index} />
              ))}
            </div>
          </div>
        </AnimatedSection>
      </div>
    </div>
  );
}
