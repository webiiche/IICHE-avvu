'use client';

import Link from 'next/link';
import { useChemWord } from '@/hooks/useChemWord';
import { TRIES, outcome, winStreak, wordFor } from '@/lib/chemword';

const LOGO: [string, string][] = [['C', 'bg-emerald-700'], ['H', 'bg-amber-700'], ['E', 'bg-slate-600'], ['M', 'bg-emerald-700']];

export default function ChemWordCard() {
  const [game] = useChemWord();
  const word = game ? wordFor(game.day).word : '';
  const result = game ? outcome(game.guesses, word) : 'playing';
  const streak = game ? winStreak(game.stats, game.day) : 0;

  return (
    <section aria-labelledby="chemword-card" className="premium-card rounded-2xl p-5 sm:p-6">
      <div className="flex gap-1" aria-hidden>
        {LOGO.map(([letter, colour], i) => (
          <span key={i} className={`flex h-9 w-9 items-center justify-center rounded-md text-lg font-extrabold text-white ${colour}`}>{letter}</span>
        ))}
      </div>
      <h3 id="chemword-card" className="mt-3 text-lg font-bold text-gray-900">ChemWord</h3>
      <p className="mt-1 min-h-10 text-sm text-gray-600">
        {!game && 'Guess the word of the day'}
        {game && result === 'playing' && (game.guesses.length
          ? `${TRIES - game.guesses.length} tries left today`
          : `Guess today's ${word.length}-letter word in ${TRIES} tries`)}
        {game && result === 'won' && `Solved in ${game.guesses.length}. A new word comes tomorrow.`}
        {game && result === 'lost' && 'Not solved today. A new word comes tomorrow.'}
        {streak > 1 && <span className="block">{streak} wins in a row</span>}
      </p>
      <Link href="/dashboard/chemword" className="btn-gradient-blue mt-4 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold">
        {result !== 'playing' ? 'See result' : game?.guesses.length ? 'Continue' : 'Play'}
      </Link>
    </section>
  );
}
