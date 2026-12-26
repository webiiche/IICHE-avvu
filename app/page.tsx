import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Celebrations from '@/components/dashboard/Celebrations';
import FestivalBanner from '@/components/dashboard/FestivalBanner';
import Atoms from '@/components/landing/Atoms';
import { display } from '@/components/landing/fonts';
import Headline from '@/components/landing/Headline';
import Intro from '@/components/landing/Intro';
import LiquidHero from '@/components/landing/LiquidHero';
import OldLinks from '@/components/landing/OldLinks';
import SiteFooter from '@/components/landing/SiteFooter';
import SiteHeader from '@/components/landing/SiteHeader';
import { factFor } from '@/lib/cheme-facts';
import { quizDay } from '@/lib/cheme-quiz';
import { festivalOn, type FestivalId } from '@/lib/festivals';
import { loadLanding } from '@/lib/landing';
import { NEW_YEAR_END, NEW_YEAR_START } from '@/lib/new-year-theme';
import { formatEventDays, istDayKey } from '@/lib/portal-date';
import './landing.css';

// Made once every five minutes and shared by all visitors. Keeps the next event, festival and daily fact right.
export const revalidate = 300;

const DESCRIPTION = 'The chemical engineering student chapter of Amrita Vishwa Vidyapeetham, Coimbatore. Events, people, free games and GATE practice.';
export const metadata: Metadata = {
  title: 'AIChE and IIChE AVVU SC',
  description: DESCRIPTION,
  openGraph: { title: 'AIChE and IIChE AVVU SC', description: DESCRIPTION, type: 'website', url: 'https://www.iicheavvu.in' },
};

/** The liquid at the top: four mixing colours and the dye that a tap drops in. */
const LIQUID: Record<FestivalId | 'new-year' | 'usual', string[]> = {
  usual: ['#3b0a6b', '#e01e5a', '#e8590c', '#0b7fd6', '#ffb01f'],
  'new-year': ['#14093f', '#6d1fd6', '#e0218a', '#0a6fe0', '#ff8a1f'],
  pongal: ['#7c1d0a', '#d9480f', '#166534', '#b45309', '#ffd43b'],
  republic: ['#14245c', '#d9661f', '#0f6b2a', '#1e3a8a', '#ffffff'],
  independence: ['#14245c', '#d9661f', '#0f6b2a', '#1e3a8a', '#ffffff'],
  holi: ['#a3125f', '#e2570f', '#0f7a4d', '#2f3fc9', '#ffd43b'],
  onam: ['#14532d', '#c2410c', '#a21556', '#3f6212', '#ffe066'],
  diwali: ['#2e1065', '#7e1b5a', '#b4530a', '#3b0764', '#ffc94d'],
};

const LINES = ['Ignite.', 'Innovate.', 'Inspire.'];

function newYearLine(today: string): string | null {
  if (today < NEW_YEAR_START || today > NEW_YEAR_END) return null;
  const days = Math.round((Date.parse('2027-01-01') - Date.parse(today)) / 86_400_000);
  if (days <= 0) return 'Happy New Year 2027!';
  return days === 1 ? '2027 begins tomorrow' : `2027 begins in ${days} days`;
}

export default async function HomePage() {
  const [next] = (await loadLanding()).upcoming;
  const now = new Date();
  const today = istDayKey(now);
  const festival = festivalOn(today);
  const newYear = newYearLine(today);
  const fact = factFor(quizDay(now));

  return (
    <div className={`lp is-home ${display.variable}`}>
      <a href="#content" className="lp-skip">Skip to content</a>
      <OldLinks />
      <Intro />
      <Celebrations />

      <main id="content">
        <div className="lp-hero">
          <LiquidHero colours={LIQUID[festival?.id ?? (newYear ? 'new-year' : 'usual')]} />
          <Atoms count={30} />
          <SiteHeader />
          <div className="lp-hero-text" data-clear>
            {newYear && <p className="lp-season">{newYear}</p>}
            <Headline lines={LINES} />
            <p className="lp-lead">We are the chemical engineering student chapter of Amrita Vishwa Vidyapeetham, Coimbatore. One team, two societies: AIChE and IIChE.</p>
            <div className="lp-actions">
              <Link href="/events" className="lp-button is-light">See events</Link>
              <Link href="/join" className="lp-button is-glass">Join us</Link>
            </div>
          </div>
          <p className="lp-hint" data-clear>Tap anywhere to start a reaction</p>
        </div>

        {next && (
          <Link href={`/events#event-${next.id}`} className="lp-next">
            <span>Next event</span>
            <strong>{next.title}</strong>
            <span>{formatEventDays(next.start, next.end)}</span>
            <ArrowRight aria-hidden />
          </Link>
        )}

        {festival && <div className="lp-section lp-festival"><FestivalBanner festival={festival} /></div>}

        <section className="lp-section lp-fact" aria-labelledby="fact">
          <h2 id="fact">{fact.dated ? 'On this day' : 'Did you know?'}</h2>
          <p>{fact.text}</p>
        </section>

        <div className="lp-section">
          <Link href="/play" className="lp-teaser">
            <span className="lp-tiles" aria-hidden>{[...'CHEMWORD'].map((letter, i) => <i key={i} style={{ animationDelay: `${i * 130}ms` }}>{letter}</i>)}</span>
            <strong>Play today’s ChemWord</strong>
            <span>One chemical engineering word a day, and three more games. No login needed.</span>
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
