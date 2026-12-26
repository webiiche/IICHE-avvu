'use client';

import Link from 'next/link';
import { useDoneToday } from '@/hooks/useDoneToday';
import { GAMES } from '@/lib/games';

/** Today's games on the dashboard. All of them are in the Games tab. */
export default function GamesCard() {
  const done = useDoneToday();
  return (
    <section aria-labelledby="games-card" className="premium-card rounded-2xl p-5 sm:p-6">
      <h3 id="games-card" className="text-lg font-bold text-gray-900">Games</h3>
      <ul className="mt-3 space-y-2">
        {GAMES.filter((game) => game.daily && game.id !== 'question').map((game) => (
          <li key={game.id}>
            <Link href={`/dashboard/games/${game.id}`} className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-gray-400/40 px-4 py-2 text-sm font-semibold text-gray-900 hover:border-indigo-400">
              {game.name}
              <span className="shrink-0 text-xs font-medium text-gray-600">{done.includes(game.id) ? '✓ Done today' : 'Play today’s'}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/dashboard/games" className="btn-gradient-blue mt-4 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold">All games</Link>
    </section>
  );
}
