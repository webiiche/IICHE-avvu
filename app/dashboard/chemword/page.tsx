'use client';

import { Delete, Share2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { KEY_ROWS, SIGN, SPOKEN, useChemWordPlay } from '@/hooks/useChemWord';
import { TRIES, gameNumber, markGuess, shareText, winStreak, type Mark } from '@/lib/chemword';
import { shareOrCopy } from '@/lib/share';

const COLOUR: Record<Mark, string> = {
  right: 'bg-emerald-700 border-emerald-700 text-white',
  near: 'bg-amber-700 border-amber-700 text-white',
  none: 'bg-slate-600 border-slate-600 text-white',
};

/** One chemical engineering word a day, the same for everyone. Only points for the wing leaderboard are sent. */
export default function ChemWordPage() {
  const { game, typed, note, press, word, meaning, result, known } = useChemWordPlay();

  const isResult = note.includes(': ');
  const keyClass = 'flex h-12 min-w-0 flex-1 items-center justify-center rounded-md border text-sm font-bold sm:h-14 sm:text-base';

  return (
    <div className="min-h-screen bg-mesh">
      <PageHeader title="ChemWord" gradientTitle />
      <main className="mx-auto max-w-lg px-2 pb-24 pt-4 sm:px-4">
        {!game ? (
          <p role="status" className="py-20 text-center text-sm text-gray-400">Loading today&apos;s word…</p>
        ) : (
          <div className="premium-card rounded-2xl p-3 sm:p-6">
            <p className="text-center text-sm text-gray-600">
              Word {gameNumber(game.day)}: {word.length} letters, about chemical engineering
            </p>

            <div className="mx-auto mt-3 flex w-full flex-col gap-1.5" style={{ maxWidth: `${word.length * 3.5}rem` }}>
              {Array.from({ length: TRIES }, (_, row) => {
                const guess = game.guesses[row];
                const letters = guess ?? (row === game.guesses.length && result === 'playing' ? typed : '');
                const marks = guess ? markGuess(guess, word) : null;
                return (
                  <div key={row} role="group" aria-label={`Try ${row + 1}`} className="flex gap-1.5">
                    {Array.from(word, (_, i) => {
                      const mark = marks?.[i];
                      return (
                        <span
                          key={i}
                          role="img"
                          aria-label={letters[i] ? `${letters[i]}${mark ? `, ${SPOKEN[mark]}` : ''}` : 'empty'}
                          className={`relative flex h-11 flex-1 items-center justify-center rounded-md border-2 text-xl font-extrabold sm:h-12 ${
                            mark ? COLOUR[mark] : letters[i] ? 'border-gray-400 text-gray-900' : 'border-gray-500/40'
                          }`}
                        >
                          {letters[i]}
                          {mark && <span className="absolute right-0.5 top-0 text-[10px] leading-tight">{SIGN[mark]}</span>}
                        </span>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* The marks of each guess are read out; on the screen the colours show them. */}
            <p role="status" className={isResult ? 'sr-only' : 'mt-2 min-h-5 text-center text-sm font-semibold text-gray-800'}>{note}</p>
            {isResult && <p className="mt-2 min-h-5" aria-hidden />}

            {result === 'playing' ? (
              <>
                <div className="mt-2 flex flex-col gap-1.5">
                  {KEY_ROWS.map((row, r) => (
                    <div key={row} className="flex gap-1">
                      {r === 2 && (
                        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => press('Enter')} className={`${keyClass} grow-[1.7] border-gray-400/50 text-gray-900 !text-xs`}>Enter</button>
                      )}
                      {Array.from(row, (letter) => (
                        <button
                          key={letter}
                          type="button"
                          // Keeps the focus off the keys, so Enter on a real keyboard still sends the guess.
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => press(letter)}
                          aria-label={known[letter] ? `${letter}, ${SPOKEN[known[letter]]}` : letter}
                          className={`${keyClass} ${known[letter] === 'none' ? 'border-transparent text-gray-500 opacity-40' : known[letter] ? COLOUR[known[letter]] : 'border-gray-400/50 text-gray-900'}`}
                        >
                          {letter}
                        </button>
                      ))}
                      {r === 2 && (
                        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => press('Backspace')} aria-label="Delete the last letter" className={`${keyClass} grow-[1.7] border-gray-400/50 text-gray-900`}>
                          <Delete className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-center text-xs text-gray-600">
                  Green ✓ right place. Orange ↔ in the word, other place. Grey: not in the word.
                </p>
              </>
            ) : (
              <div className="mt-2 text-center" role="status">
                <h2 className="text-xl font-bold text-gray-900">
                  {result === 'won' ? `Solved in ${game.guesses.length}!` : 'Not this time'}
                </h2>
                <p className="mt-2 text-base text-gray-800"><strong>{word}</strong>: {meaning.replace('___', word.toLowerCase())}</p>
                <dl className="mt-5 flex justify-center gap-6">
                  {[
                    ['Played', game.stats.played],
                    ['Solved', game.stats.wins],
                    ['In a row', winStreak(game.stats, game.day)],
                    ['Best', game.stats.best],
                  ].map(([label, value]) => (
                    <div key={label} className="flex flex-col-reverse">
                      <dt className="text-xs text-gray-600">{label}</dt>
                      <dd className="text-2xl font-bold text-gray-900">{value}</dd>
                    </div>
                  ))}
                </dl>
                <button
                  type="button"
                  onClick={() => void shareOrCopy({ title: 'ChemWord', text: shareText(game), url: `${window.location.origin}/play` })}
                  className="btn-gradient-blue mt-5 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
                >
                  <Share2 className="h-4 w-4" aria-hidden /> Share result
                </button>
                <p className="mt-3 text-sm text-gray-600">A new word comes at midnight.</p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
