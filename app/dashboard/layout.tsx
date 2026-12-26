import PortalOpening from '@/components/dashboard/PortalOpening';
import { display } from '@/components/landing/fonts';
import '@/app/portal-look.css';
import PortalPresenceProvider from '@/components/dashboard/PortalPresenceProvider';
import PortalLogoProvider from '@/components/dashboard/PortalLogoProvider';
import ServiceWorkerRegistrar from '@/components/ServiceWorkerRegistrar';
import InstallAppPrompt from '@/components/InstallAppPrompt';
import DemoModeBanner from '@/components/DemoModeBanner';
import WinnerCelebration from '@/components/election/WinnerCelebration';
import EventDayCelebration from '@/components/dashboard/EventDayCelebration';
import IicheAiLauncher from '@/components/iiche-ai/IicheAiLauncher';
import DashboardShell from '@/components/dashboard/DashboardShell';
import Celebrations from '@/components/dashboard/Celebrations';
import ThanksPopup from '@/components/ThanksPopup';
import ChristmasWish from '@/components/ChristmasWish';
import NewYearWish from '@/components/NewYearWish';

/**
 * Sync layout — no per-navigation server logo fetch (was a major delay with force-dynamic).
 * Logo resolves client-side via PortalLogoProvider + session cache.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalLogoProvider>
      <div className={`portal-look ${display.variable}`}>
      <PortalOpening />
      <div className="portal-sky" aria-hidden><i /><i /><i /><i /></div>
      <ServiceWorkerRegistrar />
      <PortalPresenceProvider>
        <DemoModeBanner />
        <DashboardShell>{children}</DashboardShell>
        <EventDayCelebration />
        <ThanksPopup />
        <Celebrations />
        <ChristmasWish />
        <NewYearWish />
        <WinnerCelebration />
        <IicheAiLauncher />
        <InstallAppPrompt />
      </PortalPresenceProvider>
      </div>
    </PortalLogoProvider>
  );
}
