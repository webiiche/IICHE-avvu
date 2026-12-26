import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Celebrations from '@/components/dashboard/Celebrations';
import FestivalBanner from '@/components/dashboard/FestivalBanner';
import { display } from '@/components/landing/fonts';
import LiveFlask from '@/components/landing/LiveFlask';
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

/** The liquid in the flask, in the colours of the day. */
const LIQUID: Record<FestivalId | 'new-year' | 'usual', string> = {
  usual: '#0b7f86',
  'new-year': '#0b7f86',
  pongal: '#d9480f',
  republic: '#1e3a8a',
  independence: '#1e3a8a',
  holi: '#c2186b',
  onam: '#c2410c',
  diwali: '#6b21a8',
};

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
          <div className="lp-hero-text">
            {newYear && <p className="lp-season">{newYear}</p>}
            <h1><span>Ignite.</span> <span>Innovate.</span> <span>Inspire.</span></h1>
            <p className="lp-lead">We are the chemical engineering student chapter of Amrita Vishwa Vidyapeetham, Coimbatore. One team, two societies: AIChE and IIChE.</p>
            <div className="lp-actions">
              <Link href="/events" className="lp-button">See events</Link>
              <Link href="/join" className="lp-button is-light">Join us</Link>
            </div>
          </div>
          <LiveFlask liquid={LIQUID[festival?.id ?? (newYear ? 'new-year' : 'usual')]} />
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
          </section>
          <Link href="/play" className="lp-teaser">
            <span className="lp-tiles" aria-hidden>{[...'CHEMWORD'].map((letter, i) => <i key={i}>{letter}</i>)}</span>
            <strong>Play today’s ChemWord</strong>
            <span>One chemical engineering word a day, and three more games. No login needed.</span>
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
