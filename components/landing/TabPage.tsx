import type { ReactNode } from 'react';
import Celebrations from '@/components/dashboard/Celebrations';
import Atoms from '@/components/landing/Atoms';
import { display } from '@/components/landing/fonts';
import LiquidHero from '@/components/landing/LiquidHero';
import SiteFooter from '@/components/landing/SiteFooter';
import SiteHeader from '@/components/landing/SiteHeader';
import type { TabId } from '@/lib/landing-tabs';
import '@/app/landing.css';

type Tab = Exclude<TabId, 'home'>;

/** The liquid at the top of a tab: four mixing colours and the dye that a tap drops in. */
const LIQUID: Record<Tab, string[]> = {
  events: ['#7a0c36', '#e5243b', '#e8590c', '#b0157a', '#ffb01f'],
  photos: ['#0b2f86', '#0b7fd6', '#6d1fd6', '#e0218a', '#ffb01f'],
  people: ['#4a0a7a', '#8a22d8', '#e0218a', '#e5243b', '#ffd43b'],
  about: ['#083a7a', '#0a86b8', '#4338ca', '#0b7fd6', '#ff8a1f'],
  games: ['#1b1470', '#1d6fd8', '#6d28d9', '#e01e5a', '#ffd43b'],
  gate: ['#1c0f5c', '#4338ca', '#8a22d8', '#0b7fd6', '#ff8a1f'],
  news: ['#083a7a', '#0b7fd6', '#6d28d9', '#e0218a', '#ff8a1f'],
  join: ['#3b0a6b', '#e01e5a', '#e8590c', '#6d1fd6', '#ffb01f'],
};

/** One tab of the public website, other than Home. */
export default function TabPage({ tab, title, low = false, children }: { tab: Tab; title: string; /** A lower top, for pages where people come to do something. */ low?: boolean; children: ReactNode }) {
  return (
    <div className={`lp is-${tab} ${display.variable}`}>
      <a href="#content" className="lp-skip">Skip to content</a>
      <Celebrations />
      <div className={`lp-top ${low ? 'is-low' : ''}`}>
        <LiquidHero colours={LIQUID[tab]} />
        <Atoms count={5} />
        <SiteHeader />
        <h1 data-clear>{title}</h1>
      </div>
      <main id="content" className="lp-section">{children}</main>
      <SiteFooter />
    </div>
  );
}
