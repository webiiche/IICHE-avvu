import PageHeader from '@/components/PageHeader';
import AnimatedDashboardCard from '@/components/dashboard/AnimatedDashboardCard';
import EventControlCards from '@/components/dashboard/EventControlCards';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import { KICKOFF_RESULTS, SMASHOFF_RESULTS } from '@/lib/event-reports/list';

/** Opened from the sidebar: every event page in one place. */
export default function EventsHubPage() {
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
            href={KICKOFF_RESULTS}
            iconName="Trophy"
            title="Kickoff"
            description="Results, winners & points table"
            iconColor="yellow-600"
            index={1}
          />
          <AnimatedDashboardCard
            href={SMASHOFF_RESULTS}
            iconName="Trophy"
            title="Smash Off"
            description="Women's badminton · results, winners & points table"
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
          <AnimatedDashboardCard
            href="/dashboard/find-photos"
            iconName="Camera"
            title="Find my photos"
            description="Take a selfie to find the event photos you are in"
            iconColor="indigo-600"
            index={4}
          />
          <EventControlCards />
        </div>
      </main>
    </div>
  );
}
