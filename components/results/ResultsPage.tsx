import type { ReactNode } from 'react';
import Link from 'next/link';
import TabPage from '@/components/landing/TabPage';
import { dayKey, dateText, timeText } from '@/lib/event-reports/format';
import { readSportsBundle } from '@/lib/event-reports/data';
import { KICKOFF_RESULTS, SMASHOFF_RESULTS } from '@/lib/event-reports/list';

const SPORTS = [
  { href: KICKOFF_RESULTS, name: 'Kick Off' },
  { href: SMASHOFF_RESULTS, name: 'Smash Off' },
];

/** The results, or null when they cannot be read while the site is being built. */
export async function loadResults<T>(name: Parameters<typeof readSportsBundle>[0]): Promise<T | null> {
  try {
    return await readSportsBundle<T>(name, 600);
  } catch (error) {
    // An error keeps the last good page. While the site is being built there is none yet.
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build') throw error;
    return null;
  }
}

export function ResultsPage({ href, title, children }: { href: string; title: string; children: ReactNode }) {
  return (
    <TabPage tab="events" title={title} low>
      <nav aria-label="Tournaments" className="lp-topics">
        {SPORTS.map((s) => (
          <Link key={s.href} href={s.href} aria-current={s.href === href ? 'page' : undefined} className={`lp-button ${s.href === href ? 'is-light' : 'is-glass'}`}>{s.name}</Link>
        ))}
      </nav>
      {children}
    </TabPage>
  );
}

export const NoResults = () => <p className="lp-intro">The results could not be loaded just now. Please try again later.</p>;

export function Summary({ ended, facts, places }: { ended: boolean; facts: string; places: [place: string, names: string[]][] }) {
  return (
    <>
      <p className="lp-ended">{ended ? 'Tournament ended' : 'Results so far'}</p>
      <p className="lp-intro">{facts}</p>
      <dl className="lp-places">
        {places.filter(([, names]) => names.length).map(([place, names]) => (
          <div key={place}><dt>{place}</dt><dd>{names.map((n) => <span key={n}>{n}</span>)}</dd></div>
        ))}
      </dl>
    </>
  );
}

export type ResultRow = { id: string; at: string; label: string; one: string; two: string; score: string; note?: string; winner: 1 | 2 | null };

/** Matches under the day they were played. */
export function Matches({ rows }: { rows: ResultRow[] }) {
  const days = [...new Set(rows.map((r) => dayKey(r.at)))];
  return (
    <div className="lp-matches">
      {days.map((day) => (
        <section key={day}>
          <h3>{dateText(`${day}T12:00:00+05:30`)}</h3>
          <ol>
            {rows.filter((r) => dayKey(r.at) === day).map((r) => (
              <li key={r.id}>
                <p className="lp-when">{r.label} · {timeText(r.at)}</p>
                <span className={r.winner === 1 ? 'is-winner' : undefined}>{r.one}</span>
                <strong>{r.score}</strong>
                <span className={r.winner === 2 ? 'is-winner' : undefined}>{r.two}</span>
                {r.note && <p className="lp-sets">{r.note}</p>}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

export function PointsTable({ title, first, heads, rows }: { title: string; first: string; heads: [short: string, full: string][]; rows: { key: string; name: string; strong?: boolean; cells: (string | number)[] }[] }) {
  return (
    <div className="lp-points">
      <table>
        <caption>{title}</caption>
        <thead><tr><th scope="col">{first}</th>{heads.map(([short, full]) => <th key={short} scope="col"><abbr title={full}>{short}</abbr></th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.key} className={r.strong ? 'is-strong' : undefined}><th scope="row">{r.name}</th>{r.cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
