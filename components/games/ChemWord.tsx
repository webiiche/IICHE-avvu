'use client';

import { useRef } from 'react';
import { Delete, Share2 } from 'lucide-react';
import { KEY_ROWS, SIGN, SPOKEN, useChemWordPlay } from '@/hooks/useChemWord';
import { TRIES, gameNumber, markGuess, shareText, winStreak } from '@/lib/chemword';
import { shareOrCopy } from '@/lib/share';

export default function ChemWord() {
  const area = useRef<HTMLDivElement>(null);
  const { game, typed, note, press, word, meaning, result, known } = useChemWordPlay({ visitors: true, within: area });
  if (!game) return <p role="status">Loading today&apos;s word…</p>;
  const spoken = note.includes(': ');

  return (
    <div ref={area} tabIndex={-1} className="lp-word">
      <div>
        <h2>Word {gameNumber(game.day)}</h2>
        <p>Find today&apos;s {word.length}-letter chemical engineering word in {TRIES} tries. Everyone gets the same word.</p>
        <ul className="lp-key">
          <li><b className="lp-tile is-right">✓</b>Right place</li>
          <li><b className="lp-tile is-near">↔</b>In the word, other place</li>
          <li><b className="lp-tile is-none" />Not in the word</li>
        </ul>
      </div>
      <div>
        <div className="lp-rows" style={{ maxWidth: `${word.length * 3.4}rem` }}>
          {Array.from({ length: TRIES }, (_, row) => {
            const guess = game.guesses[row];
            const letters = guess ?? (row === game.guesses.length && result === 'playing' ? typed : '');
            const marks = guess ? markGuess(guess, word) : null;
            return (
              <div key={row} role="group" aria-label={`Try ${row + 1}`}>
                {Array.from(word, (_, i) => {
                  const mark = marks?.[i];
                  return (
                    <span key={i} role="img" aria-label={letters[i] ? `${letters[i]}${mark ? `, ${SPOKEN[mark]}` : ''}` : 'empty'} className={`lp-tile ${mark ? `is-${mark}` : ''}`}>
                      {letters[i]}
                      {mark && <i>{SIGN[mark]}</i>}
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
        <p role="status" className={spoken ? 'sr-only' : 'lp-note'}>{note}</p>
        {spoken && <p className="lp-note" aria-hidden />}
        {result === 'playing' ? (
          <div className="lp-keys">
            {KEY_ROWS.map((row, r) => (
              <div key={row}>
                {r === 2 && <button type="button" onClick={() => press('Enter')} className="is-wide">Enter</button>}
                {Array.from(row, (letter) => (
                  <button
                    key={letter}
                    type="button"
                    // The play area takes the focus, so a real keyboard works from the first click.
                    onMouseDown={(e) => { e.preventDefault(); area.current?.focus({ preventScroll: true }); }}
                    onClick={() => press(letter)}
                    aria-label={known[letter] ? `${letter}, ${SPOKEN[known[letter]]}` : letter}
                    className={known[letter] ? `is-${known[letter]}` : ''}
                  >
                    {letter}
                  </button>
                ))}
                {r === 2 && <button type="button" onClick={() => press('Backspace')} aria-label="Delete the last letter" className="is-wide"><Delete aria-hidden /></button>}
              </div>
            ))}
          </div>
        ) : (
          <div className="lp-result" role="status">
            <h3>{result === 'won' ? `Solved in ${game.guesses.length}!` : 'Not this time'}</h3>
            <p><strong>{word}</strong>: {meaning.replace('___', word.toLowerCase())}</p>
            <p>{game.stats.wins} of {game.stats.played} solved, {winStreak(game.stats, game.day)} in a row. A new word comes at midnight.</p>
            <button type="button" className="lp-button" onClick={() => void shareOrCopy({ title: 'ChemWord', text: shareText(game), url: `${window.location.origin}/play/chemword` })}><Share2 aria-hidden /> Share result</button>
          </div>
        )}
      </div>
    </div>
  );
}
