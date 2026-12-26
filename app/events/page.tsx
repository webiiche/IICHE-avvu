import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import AddToCalendar from '@/components/events/AddToCalendar';
import ShareEvent from '@/components/events/ShareEvent';
import StartsIn from '@/components/landing/StartsIn';
import TabPage from '@/components/landing/TabPage';
import { getKickoffSiteUrl } from '@/lib/kickoff';
import { loadLanding, type LandingEvent } from '@/lib/landing';
import { eventDayKeys, formatEventDays, istDayKey } from '@/lib/portal-date';
import { SMASHOFF_SITE_URL } from '@/lib/smashoff';

// Made once every five minutes and shared by all visitors, so the database is not asked for each of them.
export const revalidate = 300;

export const metadata: Metadata = { title: 'Events | AIChE and IIChE AVVU SC', description: 'Talks, workshops, visits and sports by the chemical engineering student chapter of Amrita Vishwa Vidyapeetham, Coimbatore.' };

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
        <h2>{event.title}</h2>
        {event.about && <p className="lp-about">{event.about}</p>}
        <p className="lp-facts">{[event.wing, event.location, event.fee, event.prize && `Prizes worth ${event.prize}`].filter(Boolean).join('  ·  ')}</p>
        <div className="lp-actions">
          {event.formId && <Link href={`/forms/${event.formId}`} className="lp-button is-strong">Register</Link>}
          {sports && <a href={getKickoffSiteUrl()} className="lp-button">Kick Off scores</a>}
          {sports && <a href={SMASHOFF_SITE_URL} className="lp-button">Smash Off scores</a>}
          <ShareEvent id={event.id} title={event.title} when={formatEventDays(event.start, event.end)} location={event.location} className="lp-button" />
          <AddToCalendar path={`/events#event-${event.id}`} entry={{ id: event.id, title: event.title, start: event.start, end: event.end, duration: event.duration, location: event.location, details: event.about }} />
        </div>
      </div>
      {event.poster && <div className="lp-poster"><Image src={event.poster} alt={`Poster of ${event.title}`} fill sizes="260px" /></div>}
    </li>
  );
}

export default async function EventsPage() {
  const data = await loadLanding();
  return (
    <TabPage tab="events" title="What’s on">
      {data.upcoming.length ? (
        <ul className="lp-events">{data.upcoming.map((event, i) => <Upcoming key={event.id} event={event} next={i === 0} />)}</ul>
      ) : (
        <p className="lp-intro">No event is planned right now. New ones appear here as soon as they are approved.</p>
      )}
      {data.past.length > 0 && (
        <>
          <h2 className="lp-small-heading">Past events</h2>
          <ul className="lp-past">
            {data.past.map((event) => (
              <li key={event.id} id={`event-${event.id}`}><strong>{event.title}</strong><span>{formatEventDays(event.start, event.end)}</span></li>
            ))}
          </ul>
        </>
      )}
    </TabPage>
  );
}
