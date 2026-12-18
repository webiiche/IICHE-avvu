import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import nextDynamic from 'next/dynamic';
import { Crown, Send, ClipboardList, CalendarPlus } from 'lucide-react';
import { canManageEcElection, electionCardCopy, formatExecutiveRole } from '@/lib/ec-election';
import { canEditOtherMemberProfiles } from '@/lib/member-profile-edit';
import { chapterHeaderName, portalRoleBadges } from '@/lib/chapter';
import { isCurrentOfficePost } from '@/lib/user-approval';
import { getKickoffSiteUrl } from '@/lib/kickoff';
import { withTimeout } from '@/lib/with-timeout';
import DashboardNav from '@/components/dashboard/DashboardNav';
import AnimatedDashboardCard from '@/components/dashboard/AnimatedDashboardCard';
import AnimatedSection from '@/components/dashboard/AnimatedSection';
import AnimatedCommitteeCard from '@/components/dashboard/AnimatedCommitteeCard';
import PortalLoadingScreen from '@/components/PortalLoadingScreen';
import DashboardHero from '@/components/react-bits/DashboardHero';
import GradientMesh from '@/components/react-bits/GradientMesh';
import EventDayPreviewButton from '@/components/dashboard/EventDayPreviewButton';
import DashboardEventProgressLoader from '@/components/dashboard/DashboardEventProgressLoader';
import HiringDashboardCard from '@/components/dashboard/HiringDashboardCard';
import DashboardBusyRetry from '@/components/dashboard/DashboardBusyRetry';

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
/** Soft-fail budget so concurrent logins never hang forever on loading.tsx */
const DASHBOARD_BUDGET_MS = 5000;

function membershipCommitteeName(membership: {
  committees?: { name?: string | null } | { name?: string | null }[] | null;
}): string {
  const committee = membership.committees;
  const name = Array.isArray(committee) ? committee[0]?.name : committee?.name;
  return String(name || '').trim();
}

export default async function DashboardPage() {
  const supabase = await createClient();

  // Prefer session cookie; only hit Auth getUser when session is missing.
  const sessionRes = await withTimeout(supabase.auth.getSession(), 2500);
  let user = sessionRes?.data?.session?.user ?? null;
  if (!user) {
    const userRes = await withTimeout(supabase.auth.getUser(), 2500);
    user = userRes?.data?.user ?? null;
  }
  if (!user) {
    redirect('/login');
  }

  // Fire-and-forget — do not block first paint.
  void supabase
    .rpc('ensure_default_chat_memberships')
    .then(({ error }) => {
      if (error) console.warn('ensure_default_chat_memberships:', error.message);
    });

  const core = await withTimeout(
    (async () => {
      const [
        profileRes,
        userMembershipsRes,
        committeesRes,
        unreadDmCountRes,
        ecElectionRes,
        openProposalsRes,
      ] = await Promise.all([
        supabase
          .from('profiles')
          .select(
            'id, name, role, is_admin, is_faculty, society, executive_role, hiring_portal_only, year_of_study, academic_year',
          )
          .eq('id', user!.id)
          .single(),
        supabase
          .from('committee_members')
          .select('committee_id, position, committees(name)')
          .eq('user_id', user!.id),
        supabase
          .from('committees')
          .select('id, name, description, type, active')
          .eq('type', 'regular')
          .eq('active', true)
          .order('name'),
        supabase
          .from('direct_messages')
          .select('id', { count: 'exact', head: true })
          .eq('receiver_id', user!.id)
          .or('read.is.null,read.eq.false'),
        supabase
          .from('ec_elections')
          .select('tab_visible, status, results_visible, contestants_finalized')
          .limit(1)
          .maybeSingle(),
        supabase
          .from('events')
          .select('id', { count: 'exact', head: true })
          .in('status', [
            'review_by_cohead',
            'pending_head_approval',
            'pending_ec_approval',
            'pending_faculty_approval',
          ]),
      ]);

      if (profileRes.error || !profileRes.data) {
        return { kind: 'no_profile' as const };
      }

      const profile = profileRes.data;
      if ((profile as { hiring_portal_only?: boolean }).hiring_portal_only) {
        return { kind: 'hiring_only' as const };
      }

      const userMemberships = userMembershipsRes.data || [];
      const wingMemberships = userMemberships.filter((membership: any) => {
        if (membership.committee_id === OFFICE_BEARERS_COMMITTEE_ID) return false;
        return Boolean(membershipCommitteeName(membership));
      });
      const userCommittee = wingMemberships[0] || null;
      const userCommitteeIds = userMemberships.map((m: any) => m.committee_id).filter(Boolean);
      const isHead =
        userCommittee && ['head', 'co_head'].includes(String((userCommittee as any).position || ''));
      const committeeIdForHead = (userCommittee as any)?.committee_id || '';

      const isAdmin =
        ['super_admin', 'secretary'].includes(String((profile as any).role || '')) ||
        !!(profile as any).is_admin ||
        !!(profile as any).is_faculty;
      const isExecutive = (profile as any).executive_role !== null;
      const isFaculty = (profile as any).is_faculty === true;

      const [pendingTasksRes, headApprovalRes, ecApprovalBundle, facultyApprovalRes, refereeRes] =
        await Promise.all([
          userCommitteeIds.length > 0
            ? supabase
                .from('task_assignments')
                .select('id', { count: 'exact', head: true })
                .in('assigned_to_committee', userCommitteeIds)
                .in('status', ['approved', 'in_progress'])
            : Promise.resolve({ count: 0 }),
          isHead
            ? supabase
                .from('events')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'pending_head_approval')
                .eq('committee_id', committeeIdForHead)
            : Promise.resolve({ count: 0 }),
          isExecutive
            ? Promise.all([
                supabase.from('events').select('id').eq('status', 'pending_ec_approval'),
                supabase
                  .from('ec_approvals')
                  .select('event_id')
                  .eq('user_id', user!.id)
                  .eq('approved', true),
              ])
            : Promise.resolve([
                { data: [] as { id: string }[] },
                { data: [] as { event_id: string }[] },
              ] as const),
          isFaculty
            ? supabase
                .from('events')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'pending_faculty_approval')
            : Promise.resolve({ count: 0 }),
          supabase.from('kickoff_referees').select('user_id').eq('user_id', user!.id).maybeSingle(),
        ]);

      let pendingApprovalCount = headApprovalRes.count || 0;
      if (isExecutive) {
        const [pendingEcEventsRes, myApprovalsRes] = ecApprovalBundle as [
          { data: { id: string }[] | null },
          { data: { event_id: string }[] | null },
        ];
        const pendingEcEvents = pendingEcEventsRes.data || [];
        if (pendingEcEvents.length > 0) {
          const approvedIds = new Set((myApprovalsRes.data || []).map((a) => a.event_id));
          pendingApprovalCount += pendingEcEvents.filter((e) => !approvedIds.has(e.id)).length;
        }
      }
      pendingApprovalCount += facultyApprovalRes.count || 0;

      return {
        kind: 'ok' as const,
        profile,
        userMemberships,
        wingMemberships,
        userCommittee,
        committees: committeesRes.data || [],
        unreadDmCount: unreadDmCountRes.count ?? 0,
        electionRow: ecElectionRes.data,
        openProposalCount: openProposalsRes.count || 0,
        pendingTaskCount: pendingTasksRes.count || 0,
        pendingApprovalCount,
        isAdmin,
        isExecutive,
        isFaculty,
        isKickoffReferee: Boolean(refereeRes.data?.user_id),
      };
    })(),
    DASHBOARD_BUDGET_MS,
  );

  if (!core) {
    return <DashboardBusyRetry />;
  }
  if (core.kind === 'no_profile') {
    await supabase.auth.signOut();
    redirect('/');
  }
  if (core.kind === 'hiring_only') {
    redirect('/hiring/portal');
  }

  const {
    profile,
    userMemberships,
    wingMemberships,
    userCommittee,
    committees,
    unreadDmCount,
    electionRow,
    openProposalCount,
    pendingTaskCount,
    pendingApprovalCount,
    isAdmin,
    isExecutive,
    isFaculty,
    isKickoffReferee,
  } = core;

  const isStudent = (profile as any).role === 'student';
  const committeeNames = [
    ...new Set(wingMemberships.map((membership: any) => membershipCommitteeName(membership))),
  ];

  const election = (electionRow || null) as {
    tab_visible?: boolean;
    status?: 'nominations' | 'voting' | 'closed';
    results_visible?: boolean;
    contestants_finalized?: boolean;
  } | null;
  const electionTabVisible = !!election?.tab_visible;
  const canManageElection = canManageEcElection(
    profile as any,
    (userMemberships || []).map((m: any) => ({
      name: Array.isArray(m.committees) ? m.committees[0]?.name : m.committees?.name,
      position: m.position,
    })),
  );
  const showElectionCard = electionTabVisible || canManageElection;
  const electionCopy = electionTabVisible
    ? electionCardCopy(
        election?.status || null,
        !!election?.results_visible,
        !!election?.contestants_finalized,
      )
    : { title: 'Office bearers', description: 'Election' };

  const canEditMemberProfiles = canEditOtherMemberProfiles(profile as any, userMemberships as any);
  const userCommitteeName = userCommittee ? membershipCommitteeName(userCommittee as any) : '';
  const canManageKickoff =
    isAdmin ||
    (userCommittee &&
      userCommitteeName === 'Social and Environmental Committee' &&
      ((userCommittee as any).position === 'head' || (userCommittee as any).position === 'co_head'));

  const chatUnreadBadgeTotal = unreadDmCount;
  const hasOpenProposals = openProposalCount > 0;
  const hasPendingTasks = pendingTaskCount > 0;

  const profileName = String((profile as any).name ?? '').trim();
  const greetingFirst = profileName.split(/\s+/).filter(Boolean)[0] || 'there';

  return (
    <div className="min-h-screen bg-mesh relative">
      <GradientMesh className="opacity-30" fade="none" />
      <DashboardNav
        userName={profileName || 'Member'}
        roleBadges={portalRoleBadges(profile as any)}
        society={(profile as any).society}
      />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 relative z-10 w-full min-w-0">
        <AnimatedSection delay={0.05}>
          <DashboardHero
            firstName={greetingFirst}
            welcome={
              committeeNames.length > 0
                ? `Welcome to ${committeeNames.join(' · ')}`
                : 'Welcome to your dashboard'
            }
            actions={
              <>
                <Link
                  href="/dashboard/proposals"
                  className={`relative premium-panel rounded-2xl px-3 py-2 hover:shadow-xl transition-all border h-full ${hasOpenProposals ? 'border-indigo-400' : 'border-transparent hover:border-indigo-200'}`}
                >
                  {hasOpenProposals && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-indigo-500" />
                    </span>
                  )}
                  <span className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md shadow-indigo-500/20">
                      <Send className="w-4 h-4 text-white" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-gray-900">Proposals</span>
                      <span className="block text-[11px] text-gray-500">
                        {pendingApprovalCount > 0
                          ? `${pendingApprovalCount} waiting`
                          : 'Review and approve'}
                      </span>
                    </span>
                  </span>
                </Link>
                <Link
                  href="/dashboard/tasks"
                  className={`relative premium-panel rounded-2xl px-3 py-2 hover:shadow-xl transition-all border h-full ${hasPendingTasks ? 'border-orange-400' : 'border-transparent hover:border-orange-200'}`}
                >
                  {hasPendingTasks && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-orange-500" />
                    </span>
                  )}
                  <span className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center shadow-md shadow-orange-500/20">
                      <ClipboardList className="w-4 h-4 text-white" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-gray-900">Tasks</span>
                      <span className="block text-[11px] text-gray-500">
                        {hasPendingTasks
                          ? `${pendingTaskCount} for your wing`
                          : 'Your wing tasks'}
                      </span>
                    </span>
                  </span>
                </Link>
                <Link
                  href="/dashboard/propose-event"
                  className="premium-panel rounded-2xl px-3 py-2 hover:shadow-xl transition-all border border-transparent hover:border-purple-200 h-full"
                >
                  <span className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-fuchsia-600 flex items-center justify-center shadow-md shadow-purple-500/20">
                      <CalendarPlus className="w-4 h-4 text-white" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-gray-900">Propose</span>
                      <span className="block text-[11px] text-gray-500">New event</span>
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
                  {chapterHeaderName((profile as any).society)} ·{' '}
                  {formatExecutiveRole((profile as any).executive_role)}
                </span>
              </div>
            )}
            {isAdmin ? <EventDayPreviewButton /> : null}
          </DashboardHero>
        </AnimatedSection>

        <AnimatedSection delay={0.1}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 mb-6 sm:mb-8 items-start w-full min-w-0">
            <section className="min-w-0 w-full space-y-3">
              <h3 className="text-xl sm:text-2xl font-bold dashboard-section-title">Calendar</h3>
              <ChapterCalendar embedded />
            </section>
            <section className="min-w-0 w-full space-y-3">
              <h3 className="text-xl sm:text-2xl font-bold dashboard-section-title">Notice board</h3>
              <NoticeBoard embedded />
            </section>
          </div>
        </AnimatedSection>

        <DashboardEventProgressLoader />

        {showElectionCard && (
          <AnimatedSection delay={0.15}>
            <div className="mb-6 sm:mb-8">
              <Link href="/dashboard/election">
                <div className="premium-panel rounded-2xl p-4 sm:p-5 hover:shadow-xl transition-all cursor-pointer group border border-transparent hover:border-amber-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
                        <Crown className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900 group-hover:text-amber-700 transition-colors">
                          {electionCopy.title}
                        </h3>
                        <p className="text-xs text-gray-500">{electionCopy.description}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          </AnimatedSection>
        )}

        {isFaculty && (
          <AnimatedSection delay={0.45}>
            <div className="mb-8">
              <FacultyApprovals />
            </div>
          </AnimatedSection>
        )}

        <AnimatedSection delay={0.5}>
          <div className="mt-6 sm:mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {isAdmin && (
              <AnimatedDashboardCard
                href="/dashboard/admin"
                iconName="Users"
                title="Admin Panel"
                description="Manage committees, events, and users"
                gradient
                gradientFrom="blue-600"
                gradientTo="blue-700"
                index={0}
              />
            )}
            <AnimatedDashboardCard
              href="/dashboard/accounts"
              iconName="DollarSign"
              title="Statement of Accounts"
              description="View finance records"
              iconColor="purple-600"
              index={6}
            />
            {((!isStudent && canManageKickoff) || isKickoffReferee) && (
              <AnimatedDashboardCard
                href="/dashboard/kickoff"
                iconName="Trophy"
                title={canManageKickoff ? 'Kickoff Control' : 'Kickoff Referee'}
                description={
                  canManageKickoff
                    ? 'Manage tournament and live scores'
                    : 'Confirm squads and run live match timer'
                }
                gradient
                gradientFrom="green-600"
                gradientTo="green-700"
                index={0}
              />
            )}
            <AnimatedDashboardCard
              href="/dashboard/documents"
              iconName="Users"
              title="Documents"
              description="Wing documents"
              iconColor="indigo-600"
              index={7}
            />
            <AnimatedDashboardCard
              href="/executive"
              iconName="Crown"
              title="Office bearers"
              description="Shared by AIChE and IIChE. AIChE executives are eligible."
              iconColor="yellow-600"
              index={3}
            />
            <AnimatedDashboardCard
              href="/events"
              iconName="Calendar"
              title="All Events"
              description="Browse and register for events"
              iconColor="green-600"
              index={4}
            />
            <AnimatedDashboardCard
              href={getKickoffSiteUrl()}
              iconName="Trophy"
              title="Kickoff"
              description="Live scores, teams, lineups & points table"
              iconColor="yellow-600"
              index={5}
            />
            <HiringDashboardCard index={0} />
            <AnimatedDashboardCard
              href="/chat"
              iconName="MessageSquare"
              title="Chat"
              description="WhatsApp-style messages"
              gradient
              gradientFrom="green-600"
              gradientTo="green-700"
              index={0}
              badge={chatUnreadBadgeTotal}
            />
          </div>
        </AnimatedSection>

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

        <AnimatedSection delay={1.0}>
          <div className="mt-6 sm:mt-8">
            <h3 className="text-lg sm:text-xl font-bold dashboard-section-title mb-3 sm:mb-4">
              Committee Tools
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              <AnimatedDashboardCard
                href="/dashboard/forms"
                iconName="Users"
                title="Forms"
                description="Create and manage forms"
                iconColor="blue-600"
                index={0}
              />
              <AnimatedDashboardCard
                href="/dashboard/meetings"
                iconName="Calendar"
                title="Meetings"
                description="Schedule and track meetings"
                iconColor="green-600"
                index={1}
              />
              {canEditMemberProfiles && (
                <AnimatedDashboardCard
                  href="/dashboard/member-profiles"
                  iconName="Users"
                  title="Member profiles"
                  description="Add photos and bios for members"
                  iconColor="indigo-600"
                  index={4}
                />
              )}
              <AnimatedDashboardCard
                href="/dashboard/past-events"
                iconName="CheckCircle"
                title="Past Events"
                description="View completed events"
                iconColor="emerald-600"
                index={3}
              />
            </div>
          </div>
        </AnimatedSection>
      </div>
    </div>
  );
}
