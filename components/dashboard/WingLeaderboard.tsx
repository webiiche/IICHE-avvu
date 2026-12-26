'use client';

import { useEffect, useState } from 'react';
import { loadPortalShell } from '@/lib/portal-shell';

type Wing = { id: string; name: string; score: number; players: number; members: number };

/** This month's points from the daily games, by wing. Shows nothing if the scores cannot be loaded. */
export default function WingLeaderboard() {
  const [wings, setWings] = useState<Wing[] | null>(null);
  const [mine, setMine] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/games/wings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.wings)) setWings(data.wings);
      })
      .catch(() => {});
    void loadPortalShell().then((shell) => {
      if (active && shell) setMine(shell.memberships.map((m) => m.committee_id));
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!wings?.length) return null;
  const top = Math.max(...wings.map((wing) => wing.score));

  return (
    <section aria-labelledby="wing-board" className="premium-card rounded-2xl p-5 sm:p-6">
      <h3 id="wing-board" className="text-lg font-bold text-gray-900">Wing leaderboard</h3>
      <p className="mt-1 text-sm text-gray-600">
        {top > 0 ? 'Points per member this month' : 'No points yet this month. Play today to put your wing on top.'}
      </p>
      {top > 0 && (
        <ol className="mt-4 space-y-3">
          {wings.map((wing) => {
            const own = mine.includes(wing.id);
            // Equal scores share a place.
            const place = wings.filter((other) => other.score > wing.score).length + 1;
            return (
              <li key={wing.id}>
                <div className="flex items-baseline gap-2 text-sm">
                  <span className="w-5 shrink-0 font-bold text-gray-600">{wing.score > 0 ? place : '–'}</span>
                  <span className={`min-w-0 flex-1 text-gray-900 ${own ? 'font-bold' : ''}`}>
                    {wing.name.replace(/ (Wing|Committee)$/, '')}{own ? ' (you)' : ''}
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-gray-900">{wing.score}</span>
                </div>
                <div className="ml-7 mt-1 h-1.5 rounded-full bg-gray-500/20" aria-hidden>
                  <div className={`h-full rounded-full ${own ? 'bg-amber-500' : 'bg-indigo-400'}`} style={{ width: `${(wing.score / top) * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-4 text-xs text-gray-600">Question: 3 points if right, 1 for trying. ChemWord and Word Ladder: 6 down to 1. Updates every ten minutes.</p>
    </section>
  );
}
