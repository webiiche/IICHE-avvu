import type { ReactNode } from 'react';
import Celebrations from '@/components/dashboard/Celebrations';
import Atoms from '@/components/landing/Atoms';
import FlaskMark from '@/components/landing/FlaskMark';
import { display } from '@/components/landing/fonts';
import SiteFooter from '@/components/landing/SiteFooter';
import SiteHeader from '@/components/landing/SiteHeader';
import type { TabId } from '@/lib/landing-tabs';
import '@/app/landing.css';

/** One tab of the public website, other than Home. */
export default function TabPage({ tab, title, children }: { tab: Exclude<TabId, 'home'>; title: string; children: ReactNode }) {
  const deep = tab === 'games' || tab === 'gate' || tab === 'join';
  return (
    <div className={`lp is-${tab} ${deep ? 'is-deep' : ''} ${display.variable}`}>
      <a href="#content" className="lp-skip">Skip to content</a>
      <Celebrations />
      <SiteHeader />
      <main id="content">
        <div className="lp-top">
          <i className="lp-glow" /><i className="lp-glow" />
          <Atoms count={16} />
          <h1 data-clear>{title}</h1>
          <FlaskMark plain className="lp-top-mark" />
        </div>
        <div className="lp-section">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
