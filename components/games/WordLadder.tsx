'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, Share2, Undo2 } from 'lucide-react';
import { KEY_ROWS } from '@/hooks/useChemWord';
import { climbAndCheer, useWordLadder } from '@/hooks/useWordLadder';
import { winStreak } from '@/lib/chemword';
import { ALL_WORDS, COMMON_WORDS } from '@/lib/ladder-words';
import { isTyping } from '@/lib/new-year-theme';
import { shareOrCopy } from '@/lib/share';
import { ladderFor, ladderNumber, ladderShareText, ladderState, shortestPath, showAnswer } from '@/lib/word-ladder';

/** A word of the ladder. Letters that are already as in the last word are green, with a tick. */
function Rung({ word, goal }: { word: string; goal: string }) {
  return (
    <li className="lp-rung" aria-label={word}>
      {Array.from(word, (letter, i) => (
        <span key={i} aria-hidden className={`lp-tile ${letter === goal[i] ? 'is-right' : 'is-none'}`}>{letter}{letter === goal[i] && <i>✓</i>}</span>
      ))}
    </li>
  );
}

export default function WordLadder() {
  const area = useRef<HTMLDivElement>(null);
  const [game, save] = useWordLadder();
  const [place, setPlace] = useState(0);
  const [note, setNote] = useState('');
  const [sure, setSure] = useState(false);

  const day = game?.day ?? 0;
  const { from, to } = ladderFor(day);
  const best = useMemo(() => shortestPath(from, to, COMMON_WORDS) ?? [], [from, to]);
  const state = game ? ladderState(game) : 'playing';
  const word = game ? game.path[game.path.length - 1] : from;
  const shortest = best.length - 1;

  useEffect(() => {
    setNote('');
    setPlace(0);
    setSure(false);
  }, [day]);

  const press = useCallback((letter: string) => {
    if (!game || ladderState(game) !== 'playing') return;
    const now = game.path[game.path.length - 1];
    if (letter === now[place]) return setNote(`That letter is already ${letter}`);
    const next = now.slice(0, place) + letter + now.slice(place + 1);
    if (next !== ladderFor(game.day).to && !ALL_WORDS.has(next)) return setNote(`${next} is not in our word list`);
    setNote(game.path.includes(next) ? `Back to ${next}` : `${next}. Good.`);
    setSure(false);
    save(climbAndCheer(game, next));
  }, [game, place, save]);

  const undo = useCallback(() => {
    if (!game || game.path.length < 2 || ladderState(game) !== 'playing') return;
    setNote(`Back to ${game.path[game.path.length - 2]}`);
    save({ ...game, path: game.path.slice(0, -1) });
  }, [game, save]);

  const hint = () => {
    if (!game) return;
    // From an unusual word there may be no way with everyday words only.
    const way = shortestPath(word, to, COMMON_WORDS) ?? shortestPath(word, to, ALL_WORDS);
    if (!way) return setNote('No way on from here. Undo the last step.');
    setNote(`Hint: ${way[1]}`);
    save(climbAndCheer(game, way[1], true));
  };

  // The real keyboard works while the game has the focus, or nothing else does.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping()) return;
      const focus = document.activeElement;
      if (focus && focus !== document.body && !area.current?.contains(focus)) return;
      if (e.key === 'ArrowLeft') setPlace((i) => (i + word.length - 1) % word.length);
      else if (e.key === 'ArrowRight') setPlace((i) => (i + 1) % word.length);
      else if (e.key === 'Backspace') undo();
      else if (/^[a-z]$/i.test(e.key)) press(e.key.toUpperCase());
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press, undo, word.length]);

  if (!game) return <p role="status">Loading today&apos;s ladder…</p>;
  const steps = game.path.length - 1;

  return (
    <div ref={area} className="lp-word">
      <div>
        <h2>Ladder {ladderNumber(day)}</h2>
        <p className="lp-ladder-ends"><strong>{from}</strong> <span>to</span> <strong>{to}</strong></p>
        <p>Change one letter at a time. Every step must be a real word.</p>
        <p>It can be done in {shortest} steps, with everyday words.</p>
      </div>
      <div>
        <ol className="lp-ladder" aria-label="Your ladder">
          {(state === 'playing' ? game.path.slice(0, -1) : state === 'shown' ? best : game.path).map((step) => <Rung key={step} word={step} goal={to} />)}
          {state === 'playing' && (
            <>
              <li className="lp-rung is-now" role="group" aria-label={`Now ${word}. Choose the letter to change.`}>
                {Array.from(word, (letter, i) => (
                  <button key={i} type="button" onClick={() => setPlace(i)} aria-pressed={i === place} aria-label={`Letter ${i + 1}, ${letter}${letter === to[i] ? ', right' : ''}`} className={`lp-tile ${letter === to[i] ? 'is-right' : 'is-none'}`}>{letter}{letter === to[i] && <i>✓</i>}</button>
                ))}
              </li>
              <li className="lp-rung is-goal" aria-label={`Last word: ${to}`}>{Array.from(to, (letter, i) => <span key={i} aria-hidden className="lp-tile">{letter}</span>)}</li>
            </>
          )}
        </ol>
        <p role="status" className="lp-note">{state === 'playing' ? note || 'Tap a letter, then press its new letter' : ''}</p>
        {state === 'playing' ? (
          <>
            <div className="lp-keys">
              {KEY_ROWS.map((row) => (
                <div key={row}>
                  {Array.from(row, (letter) => <button key={letter} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => press(letter)}>{letter}</button>)}
                </div>
              ))}
            </div>
            <div className="lp-actions lp-ladder-tools">
              <button type="button" className="lp-button is-quiet" disabled={steps === 0} onClick={undo}><Undo2 aria-hidden /> Undo</button>
              <button type="button" className="lp-button is-quiet" onClick={hint}><Lightbulb aria-hidden /> Hint</button>
              <button type="button" className="lp-button is-quiet" onClick={() => (sure ? save(showAnswer(game)) : setSure(true))}>{sure ? 'Yes, end today’s game' : 'Show the answer'}</button>
            </div>
          </>
        ) : (
          <div className="lp-result" role="status">
            <h3>{state === 'shown' ? 'That was one way' : steps === shortest && !game.hints ? 'Perfect ladder!' : `Done in ${steps} steps`}</h3>
            {state === 'won' && <p>{steps === shortest ? 'No shorter way is possible.' : `The shortest way has ${shortest} steps: ${best.join(', ')}.`}{game.hints > 0 && ` You used ${game.hints} ${game.hints === 1 ? 'hint' : 'hints'}.`}</p>}
            <p>{game.stats.wins} of {game.stats.played} solved, {winStreak(game.stats, day)} in a row. New words come at midnight.</p>
            <button type="button" className="lp-button" onClick={() => void shareOrCopy({ title: 'Word Ladder', text: ladderShareText(game, shortest), url: `${window.location.origin}/play/ladder` })}><Share2 aria-hidden /> Share result</button>
          </div>
        )}
      </div>
    </div>
  );
}
