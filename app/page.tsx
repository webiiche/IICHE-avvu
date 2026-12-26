import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import AddToCalendar from '@/components/events/AddToCalendar';
import Celebrations from '@/components/dashboard/Celebrations';
import FestivalBanner from '@/components/dashboard/FestivalBanner';
import { display } from '@/components/landing/fonts';
import Later from '@/components/landing/Later';
import LiquidHero from '@/components/landing/LiquidHero';
import PhScale from '@/components/landing/PhScale';
import Photos from '@/components/landing/Photos';
import Portrait from '@/components/landing/Portrait';
import SiteFooter, { EMAIL } from '@/components/landing/SiteFooter';
import SiteHeader from '@/components/landing/SiteHeader';
import StartsIn from '@/components/landing/StartsIn';
import Wings from '@/components/landing/Wings';
import { factFor } from '@/lib/cheme-facts';
import { quizDay } from '@/lib/cheme-quiz';
import { festivalOn, type FestivalId } from '@/lib/festivals';
import { getKickoffSiteUrl } from '@/lib/kickoff';
import { loadLanding, type LandingEvent } from '@/lib/landing';
import { NEW_YEAR_END, NEW_YEAR_START } from '@/lib/new-year-theme';
import { eventDayKeys, formatEventDays, istDayKey } from '@/lib/portal-date';
import { SMASHOFF_SITE_URL } from '@/lib/smashoff';
import './landing.css';

// Made once every five minutes and shared by all visitors, so the database is not asked for each of them.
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

function newYearLine(today: string): string | null {
  if (today < NEW_YEAR_START || today > NEW_YEAR_END) return null;
  const days = Math.round((Date.parse('2027-01-01') - Date.parse(today)) / 86_400_000);
  if (days <= 0) return 'Happy New Year 2027!';
  return days === 1 ? '2027 begins tomorrow' : `2027 begins in ${days} days`;
}

function DateBlock({ event }: { event: LandingEvent }) {
  const days = eventDayKeys(event.start, event.end);
  const first = days[0] ?? istDayKey(event.start);
  const last = days.at(-1) ?? first;
  const month = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  const number = (day: string) => Number(day.slice(8));
  return (
    <p className="lp-date">
      <span className="sr-only">{formatEventDays(event.start, event.end)}</span>
      <strong aria-hidden>{number(first)}{last !== first && `–${number(last)}`}</strong>
      <span aria-hidden>{month(first)}{month(last) !== month(first) && `–${month(last)}`} {last.slice(0, 4)}</span>
    </p>
  );
}

function Upcoming({ event, next }: { event: LandingEvent; next: boolean }) {
  const sports = /kick[\s-]*off/i.test(event.title);
  return (
    <li id={`event-${event.id}`} className={`lp-event ${next ? 'is-next' : ''}`}>
      <DateBlock event={event} />
      <div className="min-w-0">
        {next && <p className="lp-soon"><StartsIn start={event.start} /></p>}
        <h3>{event.title}</h3>
        {event.about && <p className="lp-about">{event.about}</p>}
        <p className="lp-facts">{[event.location, event.fee, event.prize && `Prizes worth ${event.prize}`].filter(Boolean).join('  ·  ')}</p>
        <div className="lp-actions">
          {event.formId && <Link href={`/forms/${event.formId}`} className="lp-button is-strong">Register</Link>}
          {sports && <a href={getKickoffSiteUrl()} className="lp-button">Kick Off scores</a>}
          {sports && <a href={SMASHOFF_SITE_URL} className="lp-button">Smash Off scores</a>}
          <AddToCalendar path={`/#event-${event.id}`} entry={{ id: event.id, title: event.title, start: event.start, end: event.end, duration: event.duration, location: event.location, details: event.about }} />
        </div>
      </div>
      {event.poster && <div className="lp-poster"><Image src={event.poster} alt={`Poster of ${event.title}`} fill sizes="260px" /></div>}
    </li>
  );
}

export default async function HomePage() {
  const data = await loadLanding();
  const now = new Date();
  const today = istDayKey(now);
  const festival = festivalOn(today);
  const newYear = newYearLine(today);
  const fact = factFor(quizDay(now));
  const pictures = [
    ...data.slides,
    ...[...data.upcoming, ...data.past]
      .filter((event) => event.poster)
      .map((event) => ({ id: event.id, src: event.poster!, title: event.title, text: formatEventDays(event.start, event.end), href: null })),
  ];

  return (
    <div className={`lp ${display.variable}`}>
      <a href="#events" className="lp-skip">Skip to events</a>
      <PhScale />
      <Celebrations />

      <div className="lp-hero">
        <LiquidHero colours={LIQUID[festival?.id ?? (newYear ? 'new-year' : 'usual')]} />
        <SiteHeader />
        <div className="lp-hero-text">
          {newYear && <p className="lp-season">{newYear}</p>}
          <h1><span>Ignite.</span> <span>Innovate.</span> <span>Inspire.</span></h1>
          <p className="lp-lead">We are the chemical engineering student chapter of Amrita Vishwa Vidyapeetham, Coimbatore. One team, two societies: AIChE and IIChE.</p>
          <div className="lp-actions">
            <a href="#events" className="lp-button is-light">See events</a>
            <a href="#games" className="lp-button is-glass">Play a game</a>
          </div>
        </div>
        <p className="lp-hint">Tap the liquid to add a drop of dye</p>
      </div>

      <main>
        {festival && <div className="lp-section lp-festival"><FestivalBanner festival={festival} /></div>}

        <section id="events" className="lp-section">
          <h2>What’s on</h2>
          {data.upcoming.length ? (
            <ul className="lp-events">{data.upcoming.map((event, i) => <Upcoming key={event.id} event={event} next={i === 0} />)}</ul>
          ) : (
            <p className="lp-intro">No event is planned right now. New ones appear here as soon as they are approved.</p>
          )}
          {data.past.length > 0 && (
            <>
              <h3 className="lp-small-heading">Recently</h3>
              <ul className="lp-past">
                {data.past.slice(0, 6).map((event) => (
                  <li key={event.id}><strong>{event.title}</strong><span>{formatEventDays(event.start, event.end)}</span></li>
                ))}
              </ul>
            </>
          )}
        </section>

        {pictures.length > 0 && (
          <section id="photos" className="lp-section">
            <h2>In pictures</h2>
            <Photos pictures={pictures} />
          </section>
        )}

        <section className="lp-section lp-fact" aria-labelledby="fact">
          <h2 id="fact">{fact.dated ? 'On this day' : 'Did you know?'}</h2>
          <p>{fact.text}</p>
        </section>

        <section id="about" className="lp-section">
          <h2>About us</h2>
          <div className="lp-two">
            <div className="lp-intro">
              <p>We are students who want more from chemical engineering than lectures. We run talks by people from industry, hands-on workshops, plant visits, school outreach and a sports festival.</p>
              <p>The chapter belongs to two societies: the American Institute of Chemical Engineers (AIChE, founded in 1908) and the Indian Institute of Chemical Engineers (IIChE, founded in 1947).</p>
            </div>
            <dl className="lp-story">
              <div><dt>February 2023</dt><dd>The student chapter is formed.</dd></div>
              <div><dt>April 2023</dt><dd>Full activity begins, with 22 members.</dd></div>
              <div><dt>May 2023</dt><dd>First industrial visit, to Bharat Petroleum in Kochi.</dd></div>
              {data.people > 0 && <div><dt>Today</dt><dd>{data.people} people in {data.wings.length} wings run the chapter.</dd></div>}
            </dl>
          </div>
        </section>

        <section id="people" className="lp-section">
          <h2>The people</h2>
          {data.office.length > 0 && (
            <>
              <h3 className="lp-small-heading">Office bearers</h3>
              <ul className="lp-office">
                {data.office.map((person) => (
                  <li key={person.id}>
                    <span className="lp-office-photo"><Portrait name={person.name} photo={person.photo} sizes="(max-width: 700px) 50vw, 290px" /></span>
                    <strong>{person.name}</strong>
                    <span>{person.role}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {data.wings.length > 0 && (
            <>
              <h3 className="lp-small-heading">Our wings, as elements</h3>
              <Wings wings={data.wings} />
            </>
          )}
        </section>

        <section id="games" className="lp-section is-deep">
          <h2>Play</h2>
          <p className="lp-intro">No login needed. Pick a game and start.</p>
          <Later part="games" />
        </section>

        <section id="gate" className="lp-section is-deep">
          <h2>GATE practice</h2>
          <p className="lp-intro">Free practice for GATE Chemical Engineering. Numerical problems get new numbers every time, and every answer shows the working. We wrote these questions ourselves; they are not past papers.</p>
          <Later part="gate" />
        </section>

        <section id="join" className="lp-section is-deep">
          <h2>Join us</h2>
          <div className="lp-intro">
            {data.forms.length > 0 ? (
              <>
                <p>These forms are open now:</p>
                <div className="lp-actions">{data.forms.map((form) => <Link key={form.id} href={`/forms/${form.id}`} className="lp-button is-light">{form.title}</Link>)}</div>
              </>
            ) : (
              <p>Want to be a member, speak at an event or work with us? Write to us and tell us about yourself.</p>
            )}
            <div className="lp-actions"><a href={`mailto:${EMAIL}`} className={`lp-button ${data.forms.length ? 'is-glass' : 'is-light'}`}>Email us</a><a href="https://instagram.com/iiche_avvu" target="_blank" rel="noreferrer" className="lp-button is-glass">Instagram</a></div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
