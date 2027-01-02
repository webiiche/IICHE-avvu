import PortalOpening from '@/components/dashboard/PortalOpening';
import { display } from '@/components/landing/fonts';
import '@/app/portal-look.css';
import PortalPresenceProvider from '@/components/dashboard/PortalPresenceProvider';
import ServiceWorkerRegistrar from '@/components/ServiceWorkerRegistrar';
import InstallAppPrompt from '@/components/InstallAppPrompt';
import PushNotificationManager from '@/components/PushNotificationManager';
import DemoModeBanner from '@/components/DemoModeBanner';
import WinnerCelebration from '@/components/election/WinnerCelebration';
import EventDayCelebration from '@/components/dashboard/EventDayCelebration';
import EventReminderPing from '@/components/dashboard/EventReminderPing';
import IicheAiLauncher from '@/components/iiche-ai/IicheAiLauncher';
import DashboardShell from '@/components/dashboard/DashboardShell';
import Celebrations from '@/components/dashboard/Celebrations';
import ThanksPopup from '@/components/ThanksPopup';
import ChristmasWish from '@/components/ChristmasWish';
import NewYearWish from '@/components/NewYearWish';

/**
 * Sync layout — nothing is loaded here, because that delayed every page.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
      <div className={`portal-look ${display.variable}`}>
      <PortalOpening />
      <div className="portal-sky" aria-hidden><i /><i /><i /><i /></div>
      <ServiceWorkerRegistrar />
      <PortalPresenceProvider>
        <DemoModeBanner />
        <DashboardShell>{children}</DashboardShell>
        <EventDayCelebration />
        <EventReminderPing />
        <ThanksPopup />
        <Celebrations />
        <ChristmasWish />
        <NewYearWish />
        <WinnerCelebration />
        <IicheAiLauncher />
        <InstallAppPrompt />
        <PushNotificationManager />
      </PortalPresenceProvider>
      </div>
  );
}
