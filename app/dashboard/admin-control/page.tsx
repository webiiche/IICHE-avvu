import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import PageHeader from '@/components/PageHeader';
import AnimatedDashboardCard from '@/components/dashboard/AnimatedDashboardCard';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import { isPortalAdmin } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

/** Admins only. Opened from Admin control in the sidebar. */
export default async function AdminControlPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('profiles').select('role, is_admin').eq('id', user.id).maybeSingle();
  if (!isPortalAdmin(profile)) redirect('/dashboard');

  return (
    <div className="min-h-screen bg-mesh relative overflow-hidden">
      <DashboardAtmosphere />
      <PageHeader title="Admin control" gradientTitle />
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <AnimatedDashboardCard
            href="/dashboard/admin"
            iconName="Users"
            title="Admin Panel"
            description="Manage committees, events, and users"
            iconColor="blue-600"
            index={0}
          />
          <AnimatedDashboardCard
            href="/dashboard/member-profiles"
            iconName="Users"
            title="Member profiles"
            description="Add photos, bios and dates of birth for members"
            iconColor="indigo-600"
            index={1}
          />
        </div>
      </main>
    </div>
  );
}
