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

const DASHBOARD_POPUPS = [
  {
    recipient: 'abhinav s',
    message: 'mitta soooooh',
    dismissText: 'mame sooh',
    storageKey: 'dashboard-hi-popup-abhinav-s-v1',
  },
  {
    recipient: 'sriram sureshkumar',
    message: 'HELLO MR.KFC',
    dismissText: 'SURYA IS GREAT',
    storageKey: 'dashboard-popup-sriram-sureshkumar-v1',
  },
  {
    recipient: 'aadith jayaram',
    message: 'Sooooh mame',
    dismissText: 'mame soooh',
    storageKey: 'dashboard-popup-aadith-jayaram-v1',
  },
] as const;

/**
 * Sync layout — no per-navigation server logo fetch (was a major delay with force-dynamic).
 * Logo resolves client-side via PortalLogoProvider + session cache.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let popup: (typeof DASHBOARD_POPUPS)[number] | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('name')
      .eq('id', user.id)
      .maybeSingle();
    const name = String((profile as { name?: string } | null)?.name || '').trim();
    const normalizedName = name.replace(/\s+/g, ' ').trim().toLocaleLowerCase();
    popup = DASHBOARD_POPUPS.find((entry) => entry.recipient === normalizedName) || null;
  }

  return (
    <PortalLogoProvider>
      <ServiceWorkerRegistrar />
      <PortalPresenceProvider>
        <DemoModeBanner />
        <DashboardShell>{children}</DashboardShell>
        <EventDayCelebration />
        <ThanksPopup popup={popup} />
        <WinnerCelebration />
        <IicheAiLauncher />
        <InstallAppPrompt />
      </PortalPresenceProvider>
    </PortalLogoProvider>
  );
}
