import type { ReactNode } from 'react';
import Celebrations from '@/components/dashboard/Celebrations';
import { display } from '@/components/landing/fonts';
import PhScale from '@/components/landing/PhScale';
import SiteFooter from '@/components/landing/SiteFooter';
import SiteHeader from '@/components/landing/SiteHeader';
import { TABS, type TabId } from '@/lib/landing-tabs';
import '@/app/landing.css';

/** One tab of the public website, other than Home. */
export default function TabPage({ tab, title, children }: { tab: Exclude<TabId, 'home'>; title: string; children: ReactNode }) {
  const deep = tab === 'games' || tab === 'gate' || tab === 'join';
  return (
    <div className={`lp is-inner is-${tab} ${display.variable}`}>
      <a href="#content" className="lp-skip">Skip to content</a>
      <PhScale ph={TABS.find((item) => item.id === tab)!.ph} />
      <Celebrations />
      <SiteHeader />
      <main id="content" className={`lp-section ${deep ? 'is-deep' : ''}`}>
        <h1>{title}</h1>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
