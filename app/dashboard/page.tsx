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
        membershipsRes,
        committeesRes,
        unreadDmRes,
        electionRes,
        openProposalsRes,
      ] = await Promise.all([
        supabase
          .from('profiles')
          .select(
            'id, name, role, is_faculty, society, executive_role, year_of_study, academic_year',
          )
          .eq('id', user!.id)
          .single(),
        supabase
          .from('committee_members')
          .select('committee_id, role, committees(id, name)')
          .eq('user_id', user!.id),
        supabase.from('committees').select('id, name, description').order('name'),
        supabase
          .from('direct_messages')
          .select('id', { count: 'exact', head: true })
          .eq('receiver_id', user!.id)
          .eq('read', false),
        supabase
          .from('ec_elections')
          .select('id, status, nominations_open, voting_open')
          .eq('is_active', true)
          .maybeSingle(),
        supabase
          .from('event_proposals')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending'),
      ]);

      if (profileRes.error || !profileRes.data) {
        return null;
      }

      const memberships = membershipsRes.data || [];
      const committeeIds = memberships.map((m: any) => m.committee_id).filter(Boolean) as string[];

      const [pendingTasksRes, facultyApprovalRes] = await Promise.all([
        committeeIds.length > 0
          ? supabase
              .from('tasks')
              .select('id', { count: 'exact', head: true })
              .eq('status', 'pending')
              .in('assigned_committee_id', committeeIds)
          : Promise.resolve({ count: 0, error: null }),
        supabase
          .from('event_proposals')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending')
          .is('faculty_approved', null)
          .is('faculty_rejected', null),
      ]);

      return {
        profile: profileRes.data,
        memberships,
        committees: committeesRes.data || [],
        unreadDmCount: unreadDmRes.count || 0,
        activeElection: electionRes.data,
        openProposalCount: openProposalsRes.count || 0,
        pendingTaskCount: pendingTasksRes.count || 0,
        facultyApprovalCount: facultyApprovalRes.count || 0,
      };
    })(),
    DASHBOARD_BUDGET_MS,
  );

  if (!core) {
    return <DashboardBusyRetry />;
  }

  const {
    profile,
    memberships,
    committees,
    unreadDmCount,
    activeElection,
    openProposalCount,
    pendingTaskCount,
    facultyApprovalCount,
  } = core;

  const isAdmin = (profile as any).role === 'admin' || (profile as any).role === 'super_admin';
  const isFaculty = !!(profile as any).is_faculty;
  const isStudent = (profile as any).role === 'student';
  const isExecutive = isCurrentOfficePost((profile as any).executive_role);
  const canEditMemberProfiles = canEditOtherMemberProfiles(profile as any);
  const canManageKickoff =
    isAdmin ||
    (isExecutive &&
      ['president', 'vice_president', 'secretary', 'joint_secretary', 'treasurer'].includes(
        String((profile as any).executive_role || ''),
      ));
  const isKickoffReferee = memberships.some((m: any) => {
    const name = String(membershipCommitteeName(m) || '').toLowerCase();
    return name.includes('kickoff') && String(m.role || '').toLowerCase() === 'head';
  });

  const committeeNames = Array.from(
    new Set(
      memberships
        .map((m: any) => membershipCommitteeName(m))
        .filter((name: string) => Boolean(name)),
    ),
  );

  const electionCopy = electionCardCopy(activeElection);
  const showElectionCard =
    Boolean(activeElection) &&
    (canManageEcElection(profile as any) ||
      Boolean(activeElection?.nominations_open) ||
      Boolean(activeElection?.voting_open) ||
      activeElection?.status === 'results_published');

  const chatUnreadBadgeTotal = unreadDmCount;

  let pendingApprovalCount = 0;
  if (isAdmin || isExecutive) {
    pendingApprovalCount += openProposalCount;
  }
  pendingApprovalCount += facultyApprovalCount;

  const profileName = String((profile as any).name ?? '').trim();
  const greetingFirst = profileName.split(/\s+/).filter(Boolean)[0] || 'there';
  const hasOpenProposals = openProposalCount > 0;
  const hasPendingTasks = pendingTaskCount > 0;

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
