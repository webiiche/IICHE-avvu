import PortalPresenceProvider from '@/components/dashboard/PortalPresenceProvider';
import PortalLogoProvider from '@/components/dashboard/PortalLogoProvider';
import ServiceWorkerRegistrar from '@/components/ServiceWorkerRegistrar';
import InstallAppPrompt from '@/components/InstallAppPrompt';
import DemoModeBanner from '@/components/DemoModeBanner';
import WinnerCelebration from '@/components/election/WinnerCelebration';
import EventDayCelebration from '@/components/dashboard/EventDayCelebration';
import IicheAiLauncher from '@/components/iiche-ai/IicheAiLauncher';
import DashboardShell from '@/components/dashboard/DashboardShell';
import ThanksPopup from '@/components/ThanksPopup';
import { createClient } from '@/lib/supabase/server';

/**
 * Sync layout — no per-navigation server logo fetch (was a major delay with force-dynamic).
 * Logo resolves client-side via PortalLogoProvider + session cache.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let targetName = '';
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('name')
      .eq('id', user.id)
      .maybeSingle();
    const name = String((profile as { name?: string } | null)?.name || '').trim();
    const normalizedName = name.replace(/\s+/g, ' ').trim().toLocaleLowerCase();
    if (
      normalizedName === 'surya prakash k' ||
      (normalizedName.includes('surya') && normalizedName.includes('prakash'))
    ) {
      targetName = name || 'Surya Prakash K';
    }
  }

  return (
    <PortalLogoProvider>
      <ServiceWorkerRegistrar />
      <PortalPresenceProvider>
        <DemoModeBanner />
        <DashboardShell>{children}</DashboardShell>
        <EventDayCelebration />
        <ThanksPopup targetName={targetName} />
        <WinnerCelebration />
        <IicheAiLauncher />
        <InstallAppPrompt />
      </PortalPresenceProvider>
    </PortalLogoProvider>
  );
}
