'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FlaskConical, MapPin, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { EVENT_DAY_PREVIEW_EVENT, eventsHappeningToday, type EventDayItem } from '@/lib/event-day';
import { istDayKey } from '@/lib/portal-date';

const SEEN_KEY = 'iiche-event-day-seen';

const DEMO_EVENTS: EventDayItem[] = [
  {
    id: 'preview',
    title: 'Chapter event day (preview)',
    location: 'Campus',
  },
];

function seenKey(day: string) {
  return `${SEEN_KEY}:${day}`;
}

export default function EventDayCelebration() {
  const reduceMotion = useReducedMotion();
  const [events, setEvents] = useState<EventDayItem[]>([]);
  const [preview, setPreview] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const today = useMemo(() => istDayKey(new Date()), []);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    void (async () => {
      const { data } = await supabase
        .from('events')
        .select('id, title, event_date, end_date, location, status')
        .in('status', ['active', 'in_progress', 'faculty_approved'])
        .order('event_date', { ascending: true })
        .limit(80);

      if (cancelled) return;
      const todayEvents = eventsHappeningToday((data || []) as EventDayItem[]);
      setEvents(todayEvents);
      if (todayEvents.length === 0) return;

      try {
        const seen = localStorage.getItem(seenKey(today)) === '1';
        if (!seen) setShowPopup(true);
      } catch {
        setShowPopup(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [today]);

  useEffect(() => {
    function runPreview() {
      setPreview(true);
      setShowPopup(true);
    }
    window.addEventListener(EVENT_DAY_PREVIEW_EVENT, runPreview);
    return () => window.removeEventListener(EVENT_DAY_PREVIEW_EVENT, runPreview);
  }, []);

  function closePopup() {
    setShowPopup(false);
    if (preview && events.length === 0) {
      setPreview(false);
      return;
    }
    try {
      localStorage.setItem(seenKey(today), '1');
    } catch {
      /* ignore */
    }
  }

  const displayEvents = preview && events.length === 0 ? DEMO_EVENTS : events;
  if (displayEvents.length === 0) return null;

  const primary = displayEvents[0];
  const more = displayEvents.length - 1;
  const primaryHref =
    primary.id === 'preview' ? '/dashboard/events/progress' : `/dashboard/event-detail/${primary.id}`;

  return (
    <>
      {/* Always-on event day badge */}
      <Link
        href={primaryHref}
        className="event-day-badge"
        title={primary.title}
      >
        <span className="event-day-badge-dot" aria-hidden />
        <FlaskConical className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
        <span className="event-day-badge-label">Event day</span>
        <span className="event-day-badge-title">{primary.title}</span>
        {more > 0 ? <span className="event-day-badge-more">+{more}</span> : null}
      </Link>

      <AnimatePresence>
        {showPopup ? (
          <motion.div
            className="fixed inset-0 z-[90] flex items-center justify-center px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <button
              type="button"
              className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
              aria-label="Close"
              onClick={closePopup}
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="event-day-title"
              className="relative z-[91] w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
              initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-sky-950 px-6 pb-8 pt-7 text-white">
                {!reduceMotion ? (
                  <div className="pointer-events-none absolute inset-0" aria-hidden>
                    <span className="event-day-popup-ring event-day-popup-ring-a" />
                    <span className="event-day-popup-ring event-day-popup-ring-b" />
                  </div>
                ) : null}

                <motion.div
                  className="relative mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-300/30 bg-sky-400/10"
                  initial={reduceMotion ? false : { scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.08, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  <FlaskConical className="h-7 w-7 text-sky-200" strokeWidth={1.5} />
                </motion.div>

                <p className="relative text-center text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-300/90">
                  Event day
                </p>
                <h2
                  id="event-day-title"
                  className="relative mt-2 text-center text-xl font-semibold leading-snug text-white"
                >
                  {primary.title}
                </h2>
                {primary.location ? (
                  <p className="relative mt-2 flex items-center justify-center gap-1.5 text-sm text-slate-300">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {primary.location}
                  </p>
                ) : null}
                {more > 0 ? (
                  <p className="relative mt-2 text-center text-xs text-slate-400">
                    {more} more programme{more === 1 ? '' : 's'} today
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
                <button
                  type="button"
                  onClick={closePopup}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
                >
                  Continue
                </button>
                <Link
                  href={primaryHref}
                  onClick={closePopup}
                  className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition"
                >
                  Open event
                </Link>
              </div>

              <button
                type="button"
                onClick={closePopup}
                className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
