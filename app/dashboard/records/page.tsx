import PageHeader from '@/components/PageHeader';
import AnimatedDashboardCard from '@/components/dashboard/AnimatedDashboardCard';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';

/** Opened from Documents in the sidebar. Each page checks its own access. */
export default function RecordsPage() {
  return (
    <div className="min-h-screen bg-mesh relative overflow-hidden">
      <DashboardAtmosphere />
      <PageHeader title="Documents" gradientTitle />
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <AnimatedDashboardCard
            href="/dashboard/documents"
            iconName="FileText"
            title="Documents"
            description="Wing documents"
            iconColor="indigo-600"
            index={0}
          />
          <AnimatedDashboardCard
            href="/dashboard/accounts"
            iconName="DollarSign"
            title="Statement of Accounts"
            description="View finance records"
            iconColor="purple-600"
            index={1}
          />
        </div>
      </main>
    </div>
  );
}
