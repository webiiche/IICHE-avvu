'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import PageHeader from '@/components/PageHeader';
import PortalLoadingScreen from '@/components/PortalLoadingScreen';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import { ACADEMIC_YEAR, academicDay, type AcademicKind } from '@/lib/academic-calendar';
import { eventDayKeys, formatPortalDate, istDayKey } from '@/lib/portal-date';

/** Rows already loaded with the dashboard, so the calendar need not ask again. */
export type CalendarSource = { events: any[]; meetings: any[] };

type CalendarItem = {
  id: string;
  kind: 'event' | 'meeting';
  title: string;
  day: string;
  when: string;
  place: string;
  detail: string;
  href: string;
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const ACADEMIC_STYLE: Record<AcademicKind, { label: string; cell: string; text: string; swatch: string }> = {
  holiday: { label: 'Holiday', cell: 'border-red-200 bg-red-100', text: 'text-red-700', swatch: 'bg-red-500' },
  break: { label: 'Winter break', cell: 'border-amber-200 bg-amber-50', text: 'text-amber-800', swatch: 'bg-amber-500' },
  exam: { label: 'Exams start', cell: 'border-purple-300 bg-purple-100', text: 'text-purple-800', swatch: 'bg-purple-600' },
};

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function monthLabel(year: number, month: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/** Monday = 0 … Sunday = 6, for a calendar date in IST. */
function istMondayIndex(year: number, month: number, day: number): number {
  // Noon IST keeps the same civil date in UTC, so getUTCDay matches the IST weekday.
  const noonIst = new Date(`${year}-${pad(month)}-${pad(day)}T12:00:00+05:30`);
  return (noonIst.getUTCDay() + 6) % 7;
}

function weekdayLabel(isoDay: string): string {
  const match = isoDay.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const noonIst = new Date(`${match[1]}-${match[2]}-${match[3]}T12:00:00+05:30`);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
  }).format(noonIst);
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const next = new Date(year, month - 1 + delta, 1);
  return { year: next.getFullYear(), month: next.getMonth() + 1 };
}

export default function ChapterCalendar({ embedded = false, initial }: { embedded?: boolean; initial?: CalendarSource }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const today = istDayKey(new Date());
  const [cursor, setCursor] = useState(() => {
    const [year, month] = today.split('-').map(Number);
    return { year, month };
  });
  const [selected, setSelected] = useState(today);
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      const [{ data: events }, { data: meetings }] = initial ? [{ data: initial.events }, { data: initial.meetings }] : await Promise.all([
        supabase
          .from('events')
          .select('id, title, date, event_date, end_date, location, status, committees(name)')
          .order('date', { ascending: true }),
        supabase
          .from('meetings')
          .select('id, title, meeting_date, location, status, committee:committee_id(name)')
          .order('meeting_date', { ascending: true }),
      ]);
      if (cancelled) return;

      const planned: CalendarItem[] = [];
      for (const event of (events || []) as {
        id: string;
        title?: string | null;
        date?: string | null;
        event_date?: string | null;
        end_date?: string | null;
        location?: string | null;
        status?: string | null;
        committees?: { name?: string | null } | { name?: string | null }[] | null;
      }[]) {
        const status = String(event.status || '').toLowerCase();
        if (status === 'cancelled' || status === 'rejected') continue;
        const when = event.date || event.event_date || '';
        const days = eventDayKeys(when, event.end_date);
        if (days.length === 0) continue;
        const committee = Array.isArray(event.committees) ? event.committees[0] : event.committees;
        const wing = committee?.name || 'Chapter event';
        days.forEach((day, index) => {
          planned.push({
            id: days.length > 1 ? `${event.id}:${day}` : event.id,
            kind: 'event',
            title: event.title || 'Event',
            day,
            when: index === 0 ? when : `${day}T00:00:00+05:30`,
            place: event.location || '',
            detail: days.length > 1 ? `Day ${index + 1} of ${days.length} · ${wing}` : wing,
            href: `/dashboard/event-detail/${event.id}`,
          });
        });
      }
      for (const meeting of (meetings || []) as {
        id: string;
        title?: string | null;
        meeting_date?: string | null;
        location?: string | null;
        status?: string | null;
        committee?: { name?: string | null } | { name?: string | null }[] | null;
      }[]) {
        const status = String(meeting.status || '').toLowerCase();
        if (status === 'cancelled') continue;
        const when = meeting.meeting_date || '';
        const day = istDayKey(when);
        if (!day) continue;
        const committee = Array.isArray(meeting.committee) ? meeting.committee[0] : meeting.committee;
        planned.push({
          id: meeting.id,
          kind: 'meeting',
          title: meeting.title || 'Meeting',
          day,
          when,
          place: meeting.location || '',
          detail: committee?.name || 'Meeting',
          href: `/dashboard/meetings/${meeting.id}`,
        });
      }
      planned.sort((a, b) => a.when.localeCompare(b.when));
      setItems(planned);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [router, supabase]);

  const cells = useMemo(() => {
    const lead = istMondayIndex(cursor.year, cursor.month, 1);
    const days = new Date(cursor.year, cursor.month, 0).getDate();
    const grid: { day: string; date: number }[] = [];
    for (let index = 0; index < lead; index += 1) grid.push({ day: '', date: 0 });
    for (let date = 1; date <= days; date += 1) {
      grid.push({ day: `${cursor.year}-${pad(cursor.month)}-${pad(date)}`, date });
    }
    return grid;
  }, [cursor]);

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of items) {
      const list = map.get(item.day) || [];
      list.push(item);
      map.set(item.day, list);
    }
    return map;
  }, [items]);

  const selectedItems = byDay.get(selected) || [];
  const selectedAcademic = academicDay(selected);

  const board = (
    <div className={embedded ? 'space-y-3' : 'space-y-4'}>
      {loading ? (
        <div className="premium-panel rounded-2xl p-4 text-sm text-gray-500">Loading the calendar…</div>
      ) : (
        <>
        <div className={`premium-panel rounded-2xl ${embedded ? 'p-3' : 'p-4 sm:p-5'}`}>
          <div className={`flex flex-wrap items-center justify-between ${embedded ? 'gap-2 mb-2' : 'gap-3 mb-4'}`}>
            <button
              type="button"
              className={`rounded-lg bg-white border font-semibold text-gray-800 shrink-0 ${embedded ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'}`}
              onClick={() => setCursor((current) => shiftMonth(current.year, current.month, -1))}
            >
              Previous
            </button>
            <h2 className={`font-bold text-gray-900 text-center min-w-0 ${embedded ? 'text-sm' : ''}`}>{monthLabel(cursor.year, cursor.month)}</h2>
            <button
              type="button"
              className={`rounded-lg bg-white border font-semibold text-gray-800 shrink-0 ${embedded ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'}`}
              onClick={() => setCursor((current) => shiftMonth(current.year, current.month, 1))}
            >
              Next
            </button>
          </div>
          <div className={`grid grid-cols-7 text-center font-bold uppercase tracking-wide text-gray-500 ${embedded ? 'gap-0.5 text-[10px] mb-0.5' : 'gap-1 text-[11px] mb-1'}`}>
            {WEEKDAYS.map((day) => (
              <div key={day} className={embedded ? 'py-0.5' : 'py-1'}>{day}</div>
            ))}
          </div>
          <div className={`grid grid-cols-7 ${embedded ? 'gap-0.5' : 'gap-1'}`}>
            {cells.map((cell, index) => {
              if (!cell.day) return <div key={`empty-${index}`} className={embedded ? 'min-h-8' : 'min-h-16'} />;
              const count = byDay.get(cell.day)?.length || 0;
              const active = cell.day === selected;
              const isToday = cell.day === today;
              const academic = academicDay(cell.day);
              const style = academic && ACADEMIC_STYLE[academic.kind];
              return (
                <button
                  key={cell.day}
                  type="button"
                  onClick={() => setSelected(cell.day)}
                  title={academic?.title}
                  aria-label={[formatPortalDate(cell.day), academic?.title, count > 0 ? `${count} planned` : ''].filter(Boolean).join(', ')}
                  aria-pressed={active}
                  className={`min-w-0 border text-left ${embedded ? 'min-h-8 rounded-lg px-1 py-0.5' : 'min-h-16 rounded-xl px-1 py-1'} ${
                    style ? style.cell : active ? 'bg-teal-50' : 'border-white/80 bg-white/80'
                  } ${active ? '!border-teal-600 ring-1 ring-teal-600' : ''}`}
                >
                  <span className={`font-semibold ${embedded ? 'text-xs leading-none' : 'text-sm'} ${isToday ? 'text-teal-700' : style ? style.text : 'text-gray-900'}`}>{cell.date}</span>
                  {academic && style && !embedded && (
                    <span className={`hidden sm:block truncate text-[10px] font-semibold ${style.text}`}>{academic.title}</span>
                  )}
                  {count > 0 && (
                    <span className={`block font-bold text-indigo-700 ${embedded ? 'mt-0.5 text-[9px] leading-none' : 'mt-1 text-[10px]'}`}>
                      {embedded ? count : `${count} planned`}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className={`flex flex-wrap gap-x-4 gap-y-1 text-gray-600 ${embedded ? 'mt-2 text-[10px]' : 'mt-3 text-xs'}`}>
            {Object.values(ACADEMIC_STYLE).map((style) => (
              <span key={style.label} className="inline-flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-sm ${style.swatch}`} aria-hidden />
                {style.label}
              </span>
            ))}
            <span>College calendar {ACADEMIC_YEAR}</span>
          </div>
        </div>

        <div className="premium-panel rounded-2xl p-4 sm:p-5">
          <h2 className="font-bold text-gray-900 mb-3">
            {weekdayLabel(selected)} · {formatPortalDate(selected)} · {selectedItems.length} planned
          </h2>
          {selectedAcademic && (
            <div className={`rounded-xl border px-3 py-3 mb-2 ${ACADEMIC_STYLE[selectedAcademic.kind].cell}`}>
              <p className={`font-semibold ${ACADEMIC_STYLE[selectedAcademic.kind].text}`}>{selectedAcademic.title}</p>
              {selectedAcademic.detail && (
                <p className={`text-sm ${ACADEMIC_STYLE[selectedAcademic.kind].text}`}>{selectedAcademic.detail}</p>
              )}
            </div>
          )}
          {selectedItems.length === 0 ? (
            <p className="text-sm text-gray-500">No chapter events or meetings on this date.</p>
          ) : (
            <ul className="space-y-2">
              {selectedItems.map((item) => (
                <li key={`${item.kind}-${item.id}`}>
                  <Link href={item.href} className="block rounded-xl border border-gray-200 bg-white px-3 py-3 hover:border-teal-300">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-teal-700">
                        {item.kind === 'meeting' ? 'Meeting' : 'Event'}
                      </span>
                      <span className="text-xs text-gray-500">{item.detail}</span>
                    </div>
                    <p className="font-semibold text-gray-900 mt-1">{item.title}</p>
                    {item.place && <p className="text-sm text-gray-600">{item.place}</p>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        </>
      )}
    </div>
  );

  if (embedded) return board;

  return (
    <div className="min-h-screen bg-mesh relative overflow-hidden">
      <DashboardAtmosphere />
      <PageHeader title="IIChE Calendar" gradientTitle />
      <main className="max-w-5xl mx-auto px-3 sm:px-6 py-6 relative z-10">{board}</main>
    </div>
  );
}
