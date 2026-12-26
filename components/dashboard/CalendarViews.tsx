'use client';

import { useEffect, useMemo, useRef } from 'react';
import { academicDay } from '@/lib/academic-calendar';
import {
  clock,
  collegeItem,
  dayText,
  monthWeeks,
  placeTimed,
  timeText,
  weekDays,
  type CalendarItem,
} from '@/lib/calendar-view';

export type ViewProps = {
  day: string;
  today: string;
  byDay: Map<string, CalendarItem[]>;
  /** Narrow: a phone, or the half of the dashboard. */
  small: boolean;
  onDay: (day: string) => void;
  onOpen: (item: CalendarItem) => void;
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function itemsOn(byDay: Map<string, CalendarItem[]>, day: string): CalendarItem[] {
  const college = collegeItem(day);
  const planned = byDay.get(day) ?? [];
  if (!college) return planned;
  // Under the events of several days, so that their bars stay in one line.
  const long = planned.filter((item) => item.days.length > 1);
  return [...long, college, ...planned.filter((item) => item.days.length === 1)];
}

const isFree = (day: string) => academicDay(day)?.kind === 'holiday';

function spoken(day: string, items: CalendarItem[]): string {
  return [dayText(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), isFree(day) && 'holiday', ...items.map((item) => item.title)].filter(Boolean).join(', ');
}

/** The number of a day: filled when it is today, ringed when it is chosen. */
function DayNumber({ day, today, chosen }: { day: string; today: string; chosen: boolean }) {
  return <span className={`cal-number ${day === today ? 'is-today' : ''} ${chosen ? 'is-chosen' : ''} ${isFree(day) ? 'is-free' : ''}`}>{Number(day.slice(8))}</span>;
}

function Pill({ item, day, onOpen }: { item: CalendarItem; day: string; onOpen: (item: CalendarItem) => void }) {
  const long = item.days.length > 1;
  const first = day === item.days[0];
  const last = day === item.days[item.days.length - 1];
  // A bar has its name once in each week.
  const named = first || weekDays(day)[0] === day;
  return (
    <button
      type="button"
      data-category={item.category}
      className={`cal-pill ${long || item.from === null ? 'is-solid' : ''} ${long && !first ? 'goes-on-left' : ''} ${long && !last ? 'goes-on-right' : ''}`}
      onClick={() => onOpen(item)}
      aria-label={named ? undefined : item.title}
    >
      {named && <><i aria-hidden /><span>{item.title}</span></>}
      {item.from !== null && <time>{clock(item.from)}</time>}
    </button>
  );
}

export function MonthView({ day, today, byDay, small, onDay, onOpen }: ViewProps) {
  const month = day.slice(0, 7);
  const room = 3;
  return (
    <div className="cal-month">
      <div className="cal-weekdays" aria-hidden>{WEEKDAYS.map((name) => <span key={name}>{small ? name[0] : name}</span>)}</div>
      {monthWeeks(month).map((week) => (
        <div key={week[0]} className="cal-week-row">
          {week.map((date) => {
            const items = itemsOn(byDay, date);
            const shown = items.length > room ? items.slice(0, room - 1) : items;
            return (
              <div key={date} className={`cal-cell ${date.slice(0, 7) === month ? '' : 'is-outside'}`}>
                <button type="button" className="cal-cell-day" onClick={() => onDay(date)} aria-label={spoken(date, items)} aria-pressed={date === day} aria-current={date === today ? 'date' : undefined}>
                  <DayNumber day={date} today={today} chosen={date === day} />
                </button>
                {small ? (
                  <span className="cal-dots" aria-hidden>{items.slice(0, 3).map((item) => <i key={item.key} data-category={item.category} />)}</span>
                ) : (
                  <>
                    {shown.map((item) => <Pill key={item.key} item={item} day={date} onOpen={onOpen} />)}
                    {items.length > shown.length && <button type="button" className="cal-more" onClick={() => onDay(date)}>{items.length - shown.length} more</button>}
                  </>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Everything on one day, in words. */
export function DayList({ day, byDay, onOpen }: Pick<ViewProps, 'day' | 'byDay' | 'onOpen'>) {
  const items = itemsOn(byDay, day);
  return (
    <section className="cal-list" aria-live="polite">
      <h3>{dayText(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
      {items.length === 0 ? (
        <p>{isFree(day) ? 'Holiday. ' : ''}Nothing is planned.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.key}>
              <button type="button" data-category={item.category} onClick={() => onOpen(item)}>
                <i aria-hidden />
                <span>
                  <strong>{item.title}</strong>
                  <small>{[item.place, item.detail].filter(Boolean).join(' · ')}</small>
                </span>
                <time>{item.from === null ? 'All day' : clock(item.from)}</time>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const HOURS = Array.from({ length: 23 }, (_, i) => i + 1);

/** The hours of one day, or of a whole week side by side. */
function HourGrid({ days, today, byDay, onOpen }: { days: string[] } & Pick<ViewProps, 'today' | 'byDay' | 'onOpen'>) {
  const scroller = useRef<HTMLDivElement>(null);
  const now = new Date();
  const nowMinutes = (Math.floor(now.getTime() / 60_000) + 330) % 1440;
  const plans = days.map((date) => ({ date, whole: itemsOn(byDay, date).filter((item) => item.from === null), timed: placeTimed(byDay.get(date) ?? []) }));
  const earliest = Math.min(9 * 60, ...plans.flatMap((plan) => plan.timed.map((one) => one.from)));

  // Opens just above the first thing of the day, or at 8 in the morning.
  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = ((earliest - 60) / 1440) * box.scrollHeight;
  }, [earliest, days[0]]);

  return (
    <div className="cal-hours" style={{ '--days': days.length } as React.CSSProperties}>
      {plans.some((plan) => plan.whole.length > 0) && (
        <div className="cal-whole">
          <span>All day</span>
          {plans.map((plan) => <div key={plan.date}>{plan.whole.map((item) => <Pill key={item.key} item={item} day={plan.date} onOpen={onOpen} />)}</div>)}
        </div>
      )}
      <div ref={scroller} className="cal-scroll" tabIndex={0} role="group" aria-label="Hours of the day">
        <div className="cal-track">
          {HOURS.map((hour) => <span key={hour} className="cal-hour" style={{ top: `${(hour / 24) * 100}%` }}>{clock(hour * 60)}</span>)}
          {plans.map((plan, i) => (
            <div key={plan.date} className="cal-column" style={{ gridColumn: i + 2 }}>
              {plan.timed.map(({ item, from, to, column, columns }) => (
                <button
                  key={item.key}
                  type="button"
                  data-category={item.category}
                  className={`cal-block ${to - from < 45 ? 'is-short' : ''} ${columns > 1 ? 'is-shared' : ''}`}
                  onClick={() => onOpen(item)}
                  style={{ top: `${(from / 1440) * 100}%`, height: `${((to - from) / 1440) * 100}%`, left: `${(column / columns) * 100}%`, width: `${100 / columns}%` }}
                >
                  <strong>{item.title}</strong>
                  <small>{timeText(item)}{item.place && ` · ${item.place}`}</small>
                </button>
              ))}
              {plan.date === today && <span className="cal-now" style={{ top: `${(nowMinutes / 1440) * 100}%` }} aria-hidden />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function WeekStrip({ day, today, byDay, onDay }: Pick<ViewProps, 'day' | 'today' | 'byDay' | 'onDay'>) {
  return (
    <div className="cal-strip">
      {weekDays(day).map((date, i) => {
        const items = itemsOn(byDay, date);
        return (
          <button key={date} type="button" onClick={() => onDay(date)} aria-label={spoken(date, items)} aria-pressed={date === day} aria-current={date === today ? 'date' : undefined}>
            <span>{WEEKDAYS[i]}</span>
            <DayNumber day={date} today={today} chosen={date === day} />
            <span className="cal-dots" aria-hidden>{items.slice(0, 3).map((item) => <i key={item.key} data-category={item.category} />)}</span>
          </button>
        );
      })}
    </div>
  );
}

export function DayView(props: ViewProps) {
  return (
    <>
      <WeekStrip {...props} />
      <HourGrid days={[props.day]} today={props.today} byDay={props.byDay} onOpen={props.onOpen} />
    </>
  );
}

export function WeekView({ day, today, byDay, small, onDay, onOpen }: ViewProps) {
  const days = weekDays(day);
  // Seven columns of hours do not fit on a phone, so there the week is a list.
  if (small) return <div className="cal-week-list">{days.map((date) => <DayList key={date} day={date} byDay={byDay} onOpen={onOpen} />)}</div>;
  return (
    <>
      <div className="cal-over-hours"><WeekStrip day={day} today={today} byDay={byDay} onDay={onDay} /></div>
      <HourGrid days={days} today={today} byDay={byDay} onOpen={onOpen} />
    </>
  );
}

export function YearView({ day, today, byDay, onDay, onMonth }: ViewProps & { onMonth: (day: string) => void }) {
  const year = day.slice(0, 4);
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`), [year]);
  return (
    <div className="cal-year">
      {months.map((month) => (
        <section key={month}>
          <button type="button" className={`cal-year-name ${today.startsWith(month) ? 'is-now' : ''}`} onClick={() => onMonth(today.startsWith(month) ? today : `${month}-01`)}>
            {dayText(`${month}-01`, { month: 'long' })}
          </button>
          <div>
            {monthWeeks(month).flat().map((date) => {
              if (date.slice(0, 7) !== month) return <span key={date} />;
              const [first] = byDay.get(date) ?? [];
              return (
                <button key={date} type="button" onClick={() => onDay(date)} aria-label={spoken(date, itemsOn(byDay, date))} aria-current={date === today ? 'date' : undefined}>
                  <span className={`${date === today ? 'is-today' : ''} ${isFree(date) ? 'is-free' : ''}`}>{Number(date.slice(8))}</span>
                  {first && <i data-category={first.category} aria-hidden />}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

