import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Celebrations from '@/components/dashboard/Celebrations';
import FestivalBanner from '@/components/dashboard/FestivalBanner';
import Atoms from '@/components/landing/Atoms';
import { display } from '@/components/landing/fonts';
import LiquidHero from '@/components/landing/LiquidHero';
import LiveFlask, { type Liquid } from '@/components/landing/LiveFlask';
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

/** The liquid in the flask on festival days. */
const LIQUID: Record<FestivalId, Liquid> = {
  pongal: ['#ffd23f', '#d9480f'],
  republic: ['#ff9933', '#138808'],
  independence: ['#ff9933', '#138808'],
  holi: ['#ffd23f', '#e0218a'],
  onam: ['#ffe066', '#c2410c'],
  diwali: ['#ffc94d', '#b4233a'],
};

/** From the logos: the dark red of AIChE, the teal and lime of IIChE. The last one is the dye of a tap. */
const LOGO_COLOURS = ['#6b0b2c', '#a31941', '#d8365f', '#0f7480', '#b9d948'];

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
    <div className={`lp ${display.variable}`}>
      <a href="#content" className="lp-skip">Skip to content</a>
      <OldLinks />
      <Celebrations />
      <SiteHeader />

      <main id="content">
        <div className="lp-hero">
          <LiquidHero colours={LOGO_COLOURS} />
          <Atoms count={26} />
          <div className="lp-hero-text" data-clear>
            {newYear && <p className="lp-season">{newYear}</p>}
            <h1 aria-label={LINES.join(' ')}>
              {LINES.map((line, i) => (
                <span key={line} aria-hidden>
                  {[...line].map((letter, j) => <i key={j} style={{ animationDelay: `${i * 180 + j * 45}ms` }}>{letter}</i>)}
                </span>
              ))}
            </h1>
            <p className="lp-lead">We are the chemical engineering student chapter of Amrita Vishwa Vidyapeetham, Coimbatore. One team, two societies: AIChE and IIChE.</p>
            <div className="lp-actions">
              <Link href="/events" className="lp-button is-light">See events</Link>
              <Link href="/join" className="lp-button is-glass">Join us</Link>
            </div>
          </div>
          <div className="lp-art">
            <div className="lp-fan" />
            <LiveFlask festive={festival ? LIQUID[festival.id] : null} />
          </div>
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

        <div className="lp-section lp-duo">
          <section className="lp-fact" aria-labelledby="fact">
            <h2 id="fact">{fact.dated ? 'On this day' : 'Did you know?'}</h2>
            <p>{fact.text}</p>
            <svg viewBox="-60 -60 120 120" className="lp-ring" aria-hidden><path d="M0-50 43-25V25L0 50-43 25V-25Z" /><circle r="27" /></svg>
          </section>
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
