import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import PageHeader from '@/components/PageHeader';
import AnimatedDashboardCard from '@/components/dashboard/AnimatedDashboardCard';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import { isEventLogisticsCommittee } from '@/lib/event-logistics';
import { getKickoffSiteUrl } from '@/lib/kickoff';
import { isPortalAdmin } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

/** Opened from the sidebar: every event page in one place. */
export default async function EventsHubPage() {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) redirect('/login');
  const userId = session.user.id;

  const [{ data: profile }, { data: memberships }, { data: referee }] = await Promise.all([
    supabase.from('profiles').select('role, is_admin, is_faculty').eq('id', userId).maybeSingle(),
    supabase.from('committee_members').select('position, committees(name)').eq('user_id', userId),
    supabase.from('kickoff_referees').select('user_id').eq('user_id', userId).maybeSingle(),
  ]);

  const canManage =
    isPortalAdmin(profile) ||
    profile?.is_faculty === true ||
    ((memberships || []) as any[]).some((m) => {
      const committee = Array.isArray(m.committees) ? m.committees[0] : m.committees;
      return isEventLogisticsCommittee(committee?.name) && ['head', 'co_head'].includes(String(m.position));
    });
  const isReferee = !!referee;

  return (
    <div className="min-h-screen bg-mesh relative overflow-hidden">
      <DashboardAtmosphere />
      <PageHeader title="Events" gradientTitle />
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          <AnimatedDashboardCard
            href="/events"
            iconName="Calendar"
            title="All Events"
            description="Browse and register for events"
            iconColor="green-600"
            index={0}
          />
          <AnimatedDashboardCard
            href={getKickoffSiteUrl()}
            iconName="Trophy"
            title="Kickoff"
            description="Live scores, teams, lineups & points table"
            iconColor="yellow-600"
            index={1}
          />
          <AnimatedDashboardCard
            href="/smashoff"
            iconName="Trophy"
            title="Smash Off"
            description="Badminton tournament · scores and standings"
            iconColor="red-600"
            index={2}
          />
          <AnimatedDashboardCard
            href="/dashboard/past-events"
            iconName="CheckCircle"
            title="Past Events"
            description="View completed events"
            iconColor="emerald-600"
            index={3}
          />
          {(canManage || isReferee) && (
            <AnimatedDashboardCard
              href="/dashboard/kickoff"
              iconName="Trophy"
              title={canManage ? 'Kickoff Control' : 'Kickoff Referee'}
              description={canManage ? 'Manage tournament and live scores' : 'Confirm squads and run live match timer'}
              gradient
              gradientFrom="green-600"
              gradientTo="green-700"
              index={4}
            />
          )}
          {canManage && (
            <AnimatedDashboardCard
              href="/dashboard/smashoff"
              iconName="Trophy"
              title="Smash Off Control"
              description="Manage players, matches and live scores"
              gradient
              gradientFrom="rose-600"
              gradientTo="rose-700"
              index={5}
            />
          )}
        </div>
      </main>
    </div>
  );
}
