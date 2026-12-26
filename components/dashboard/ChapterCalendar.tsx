'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronLeft, ChevronRight, Clock, MapPin, Users, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import PageHeader from '@/components/PageHeader';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import { DayList, DayView, MonthView, WeekView, YearView } from '@/components/dashboard/CalendarViews';
import { ACADEMIC_YEAR } from '@/lib/academic-calendar';
import {
  calendarItems,
  CATEGORY_LABELS,
  dayText,
  itemsByDay,
  KIND_LABELS,
  periodTitle,
  stepDay,
  timeText,
  weekStart,
  type CalendarCategory,
  type CalendarItem,
  type CalendarView,
} from '@/lib/calendar-view';
import { istDayKey } from '@/lib/portal-date';
import '@/app/calendar.css';

/** Rows already loaded with the dashboard, so the calendar need not ask again. */
export type CalendarSource = { events: any[]; meetings: any[] };

const VIEWS: CalendarView[] = ['day', 'week', 'month', 'year'];
const SMALL_WIDTH = 640;

function whenText(item: CalendarItem): string {
  const long: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
  const first = dayText(item.days[0], long);
  if (item.days.length > 1) return `${first} to ${dayText(item.days[item.days.length - 1], long)}`;
  return item.from === null ? first : `${first}, ${timeText(item)}`;
}

function Details({ item, onClose }: { item: CalendarItem | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (item) dialog.current?.showModal();
    else dialog.current?.close();
  }, [item]);
  return (
    <dialog ref={dialog} className="cal-details" aria-labelledby="cal-details-title" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      {item && (
        <div data-category={item.category}>
          <button type="button" className="cal-close" onClick={onClose} aria-label="Close"><X aria-hidden /></button>
          <p className="cal-kind"><i aria-hidden />{KIND_LABELS[item.category]}</p>
          <h2 id="cal-details-title">{item.title}</h2>
          <ul>
            <li><Clock aria-hidden />{whenText(item)}</li>
            {item.place && <li><MapPin aria-hidden />{item.place}</li>}
            {item.detail && <li><Users aria-hidden />{item.detail}</li>}
          </ul>
          {item.href && <Link href={item.href} className="cal-open">{item.category === 'meeting' ? 'Open meeting' : 'Open event'} <ArrowRight aria-hidden /></Link>}
        </div>
      )}
    </dialog>
  );
}

export default function ChapterCalendar({ embedded = false, initial }: { embedded?: boolean; initial?: CalendarSource }) {
  const router = useRouter();
  const today = istDayKey(new Date());
  const [day, setDay] = useState(today);
  const [view, setView] = useState<CalendarView>('month');
  /** How the next view comes in. */
  const [move, setMove] = useState<'next' | 'back' | 'in' | 'out' | ''>('');
  const [open, setOpen] = useState<CalendarItem | null>(null);
  const [loaded, setLoaded] = useState<CalendarSource | null>(initial ?? null);
  const [failed, setFailed] = useState(false);
  const [small, setSmall] = useState(embedded);
  const box = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (loaded || failed) return;
    let cancelled = false;
    void (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      const [events, meetings] = await Promise.all([
        supabase.from('events').select('id, title, date, event_date, end_date, location, status, committees(name)').order('date', { ascending: true }),
        supabase.from('meetings').select('id, title, meeting_date, duration, location, status, committee:committee_id(name)').order('meeting_date', { ascending: true }),
      ]);
      if (cancelled) return;
      if (events.error || meetings.error) setFailed(true);
      else setLoaded({ events: events.data ?? [], meetings: meetings.data ?? [] });
    })();
    return () => { cancelled = true; };
  }, [loaded, failed, router]);

  // The room it has decides the layout, not the screen: on the dashboard it has only half of it.
  useEffect(() => {
    if (!box.current) return;
    const watcher = new ResizeObserver(([entry]) => setSmall(entry.contentRect.width < SMALL_WIDTH));
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const byDay = useMemo(() => itemsByDay(calendarItems(loaded?.events ?? [], loaded?.meetings ?? [])), [loaded]);

  const show = (nextView: CalendarView, nextDay: string) => {
    const zoom = VIEWS.indexOf(nextView) - VIEWS.indexOf(view);
    if (zoom) setMove(zoom < 0 ? 'in' : 'out');
    else if (nextDay !== day) setMove(nextDay > day ? 'next' : 'back');
    setView(nextView);
    setDay(nextDay);
  };
  const step = (by: 1 | -1) => show(view, stepDay(view, day, by, today));

  const views = { day, today, byDay, small, onDay: (next: string) => show(view === 'year' ? 'day' : view, next), onOpen: setOpen };
  // A new key starts the animation. Another day in the same month or week keeps the page still.
  const period = view === 'week' ? weekStart(day) : periodTitle(view, day);

  const board = (
    <div ref={box} className={`cal ${small ? 'is-small' : ''}`}>
      <header>
        <h2 aria-live="polite">{periodTitle(view, day)}</h2>
        <div className="cal-tabs" role="group" aria-label="View">
          <i aria-hidden style={{ transform: `translateX(${VIEWS.indexOf(view) * 100}%)` }} />
          {VIEWS.map((name) => <button key={name} type="button" aria-pressed={view === name} onClick={() => show(name, day)}>{name[0].toUpperCase() + name.slice(1)}</button>)}
        </div>
        <div className="cal-steps">
          <button type="button" onClick={() => step(-1)} aria-label={`Previous ${view}`}><ChevronLeft aria-hidden /></button>
          <button type="button" onClick={() => show(view, today)}>Today</button>
          <button type="button" onClick={() => step(1)} aria-label={`Next ${view}`}><ChevronRight aria-hidden /></button>
        </div>
      </header>
      {failed ? (
        <p className="cal-note">The calendar could not be loaded. <button type="button" onClick={() => setFailed(false)}>Try again</button></p>
      ) : (
        <>
          {!loaded && <p className="cal-note" role="status">Loading events…</p>}
          <div
            className="cal-stage"
            onTouchStart={(event) => { touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }}
            onTouchEnd={(event) => {
              const from = touch.current;
              touch.current = null;
              if (!from) return;
              const x = event.changedTouches[0].clientX - from.x;
              const y = event.changedTouches[0].clientY - from.y;
              if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 2) step(x < 0 ? 1 : -1);
            }}
          >
            <div key={`${view}/${period}`} className="cal-view" data-move={move}>
              {view === 'day' && <DayView {...views} />}
              {view === 'week' && <WeekView {...views} />}
              {view === 'month' && <MonthView {...views} />}
              {view === 'year' && <YearView {...views} onMonth={(next) => show('month', next)} />}
            </div>
          </div>
          {view === 'month' && <DayList day={day} byDay={byDay} onOpen={setOpen} />}
        </>
      )}
      <footer>
        {(Object.keys(CATEGORY_LABELS) as CalendarCategory[]).map((name) => <span key={name} data-category={name}><i aria-hidden />{CATEGORY_LABELS[name]}</span>)}
        <span>College calendar {ACADEMIC_YEAR}</span>
      </footer>
      <Details item={open} onClose={() => setOpen(null)} />
    </div>
  );

  if (embedded) return board;

  return (
    <div className="min-h-screen bg-mesh relative overflow-hidden">
      <DashboardAtmosphere />
      <PageHeader title="IIChE Calendar" gradientTitle />
      <main className="max-w-6xl mx-auto px-3 sm:px-6 py-6 relative z-10">{board}</main>
    </div>
  );
}
