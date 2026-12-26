'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Share2 } from 'lucide-react';
import { KEY_ROWS, SIGN, SPOKEN, useChemWordPlay } from '@/hooks/useChemWord';
import { useDailyQuestion } from '@/hooks/useDailyQuestion';
import { questionFor } from '@/lib/cheme-quiz';
import { TRIES, gameNumber, markGuess, shareText, winStreak } from '@/lib/chemword';
import { elementRound, type Round } from '@/lib/elements';
import { LIMIT, SAFE, START, step, type Reactor } from '@/lib/reactor';
import { shareOrCopy } from '@/lib/share';

function useBest(key: string): [number, (score: number) => void] {
  const [best, setBest] = useState(0);
  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem(key)) || 0);
    } catch {}
  }, [key]);
  const save = useCallback((score: number) => {
    setBest((before) => {
      if (score <= before) return before;
      try {
        localStorage.setItem(key, String(score));
      } catch {}
      return score;
    });
  }, [key]);
  return [best, save];
}

function ChemWord() {
  const area = useRef<HTMLDivElement>(null);
  const { game, typed, note, press, word, meaning, result, known } = useChemWordPlay({ visitors: true, within: area });
  if (!game) return <p role="status">Loading today&apos;s word…</p>;
  const spoken = note.includes(': ');

  return (
    <div ref={area} tabIndex={-1} className="lp-word">
      <div>
        <h3>ChemWord {gameNumber(game.day)}</h3>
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
            <h4>{result === 'won' ? `Solved in ${game.guesses.length}!` : 'Not this time'}</h4>
            <p><strong>{word}</strong>: {meaning.replace('___', word.toLowerCase())}</p>
            <p>{game.stats.wins} of {game.stats.played} solved, {winStreak(game.stats, game.day)} in a row. A new word comes at midnight.</p>
            <button type="button" className="lp-button" onClick={() => void shareOrCopy({ title: 'ChemWord', text: shareText(game), url: `${window.location.origin}/play` })}><Share2 aria-hidden /> Share result</button>
          </div>
        )}
      </div>
    </div>
  );
}

const RUSH_SECONDS = 60;

function ElementRush() {
  const [round, setRound] = useState<Round | null>(null);
  const [score, setScore] = useState(0);
  const [end, setEnd] = useState(0);
  const [left, setLeft] = useState(0);
  const [last, setLast] = useState<{ right: boolean; text: string } | null>(null);
  const [best, saveBest] = useBest('portal-element-rush');
  const playing = !!round && left > 0;

  useEffect(() => {
    if (!end) return;
    const tick = () => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [end]);
  useEffect(() => {
    if (round && end && left === 0 && Date.now() >= end) saveBest(score);
  }, [end, left, round, saveBest, score]);

  const start = () => {
    setScore(0);
    setLast(null);
    setRound(elementRound(null));
    setLeft(RUSH_SECONDS);
    setEnd(Date.now() + RUSH_SECONDS * 1000);
  };
  const choose = (option: string) => {
    if (!round || Date.now() >= end) return;
    const right = option === round.right;
    if (right) setScore(score + 1);
    // A wrong answer costs three seconds, so guessing does not pay.
    else setEnd(end - 3000);
    setLast({ right, text: right ? 'Right' : `${round.ask} is ${round.right}` });
    setRound(elementRound(round.ask));
  };

  return (
    <div className="lp-word">
      <div>
        <h3>Element Rush</h3>
        <p>Match symbols and elements for 60 seconds. A wrong answer costs three seconds.</p>
        {best > 0 && <p>Your best: <strong>{best}</strong></p>}
      </div>
      {playing ? (
        <div>
          <div className="lp-rush-top"><span>{score} right</span><span>{left} s</span></div>
          <div className="lp-bar"><i style={{ width: `${(left / RUSH_SECONDS) * 100}%` }} /></div>
          <p className="lp-ask">{round.ask}</p>
          <div className="lp-options">
            {round.options.map((option) => <button key={option} type="button" onClick={() => choose(option)}>{option}</button>)}
          </div>
          <p role="status" className="lp-note">{last?.text}</p>
        </div>
      ) : (
        <div className="lp-result">
          {round && <h4 role="status">{score} right{score > 0 && score >= best ? ', your best so far!' : ''}</h4>}
          <button type="button" className="lp-button" onClick={start}>{round ? 'Play again' : 'Start'}</button>
        </div>
      )}
    </div>
  );
}

function Runaway() {
  const [now, setNow] = useState<Reactor | null>(null);
  const [held, setHeld] = useState(false);
  const open = useRef(false);
  const [best, saveBest] = useBest('portal-runaway');
  const running = !!now && !now.ended;

  const valve = (on: boolean) => {
    open.current = on;
    setHeld(on);
  };

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (time - last < 30) return;
      const dt = Math.min(0.06, (time - last) / 1000);
      last = time;
      setNow((state) => state && step(state, open.current, dt));
    };
    raf = requestAnimationFrame(loop);
    const release = () => valve(false);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
    };
  }, [running]);
  useEffect(() => {
    if (now?.ended) saveBest(Math.floor(now.points));
  }, [now, saveBest]);

  const temperature = now?.temperature ?? START.temperature;
  const part = (value: number) => Math.min(1, Math.max(0, (value - LIMIT.cold) / (LIMIT.hot - LIMIT.cold)));
  const hue = 210 - part(temperature) * 210;

  return (
    <div className="lp-word">
      <div>
        <h3>Runaway</h3>
        <p>This reaction gives off heat, and the hotter it gets, the faster it goes. Hold the cooling valve open to keep it between {SAFE.low} and {SAFE.high} °C.</p>
        {best > 0 && <p>Your best: <strong>{best} points</strong></p>}
      </div>
      <div>
        <svg viewBox="0 0 360 190" className="lp-reactor" role="img" aria-label={`Reactor at ${Math.round(temperature)} °C`}>
          <rect x="104" y="16" width="152" height="160" rx="42" fill="none" stroke={held && running ? '#38bdf8' : '#5b5383'} strokeWidth="8" />
          <rect x="116" y="28" width="128" height="136" rx="32" fill="#1d1938" />
          <path d="M116 78H244V132A32 32 0 0 1 212 164H148A32 32 0 0 1 116 132Z" fill={`hsl(${hue} 88% 56%)`} />
          {running && [0, 1, 2, 3, 4].map((i) => <circle key={i} cx={136 + i * 22} cy="150" r={3 + (i % 3)} fill="#fff" opacity=".65" className="lp-bubble" style={{ animationDuration: `${Math.max(0.35, 2.6 - part(temperature) * 2.2) + i * 0.13}s`, animationDelay: `${-i * 0.4}s` }} />)}
          <text x="180" y="66" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="800">{Math.round(temperature)} °C</text>
          <text x="52" y="88" textAnchor="middle" fill="#cfcbe8" fontSize="13">Cooling</text>
          <text x="52" y="110" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="700">{Math.round((now?.cooling ?? 0) * 100)}%</text>
          <text x="308" y="88" textAnchor="middle" fill="#cfcbe8" fontSize="13">Points</text>
          <text x="308" y="110" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="700">{Math.floor(now?.points ?? 0)}</text>
        </svg>
        <div className="lp-gauge" aria-hidden>
          <i style={{ left: `${part(SAFE.low) * 100}%`, width: `${(part(SAFE.high) - part(SAFE.low)) * 100}%` }} />
          <b style={{ left: `${part(temperature) * 100}%` }} />
        </div>
        {running ? (
          <button
            type="button"
            className={`lp-valve ${held ? 'is-open' : ''}`}
            onPointerDown={() => valve(true)}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if (e.key !== ' ' && e.key !== 'Enter') return;
              e.preventDefault();
              valve(true);
            }}
            onKeyUp={() => valve(false)}
          >
            {held ? 'Cooling water on' : 'Hold to cool'}
          </button>
        ) : (
          <div className="lp-result">
            {now?.ended && (
              <div role="status">
                <h4>{now.ended === 'hot' ? 'Thermal runaway!' : 'The reaction went cold'}</h4>
                <p>{Math.floor(now.points)} points in {Math.round(now.time)} seconds. {now.ended === 'hot' ? 'Real plants have relief valves and quench systems for this.' : 'Too much cooling stops a reaction too.'}</p>
              </div>
            )}
            <button type="button" className="lp-button" onClick={() => { valve(false); setNow(START); }}>{now ? 'Try again' : 'Start the reactor'}</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Question() {
  const { day, chosen, streak, choose } = useDailyQuestion(true);
  if (day === null) return <p role="status">Loading today&apos;s question…</p>;
  const { question, order } = questionFor(day);
  return (
    <div className="lp-word">
      <div>
        <h3>Question of the day</h3>
        <p>One question every day, the same for everyone.</p>
        {streak > 0 && <p>{streak} {streak === 1 ? 'day' : 'days'} in a row</p>}
      </div>
      <div>
        <p className="lp-question">{question.q}</p>
        <div className="lp-options">
          {order.map((i) => (
            <button key={i} type="button" disabled={chosen !== null} onClick={() => choose(i)} className={chosen === null ? '' : i === 0 ? 'is-right' : i === chosen ? 'is-wrong' : ''}>
              {question.options[i]}{chosen !== null && i === 0 && ' ✓'}{chosen === i && i !== 0 && ' ✗'}
            </button>
          ))}
        </div>
        <p role="status" className="lp-note">{chosen !== null && <><strong>{chosen === 0 ? 'Correct!' : 'Not this time.'}</strong> {question.why}</>}</p>
      </div>
    </div>
  );
}

const GAMES = [
  { id: 'chemword', name: 'ChemWord', Game: ChemWord },
  { id: 'rush', name: 'Element Rush', Game: ElementRush },
  { id: 'runaway', name: 'Runaway', Game: Runaway },
  { id: 'question', name: 'Question of the day', Game: Question },
];

/** Free for everyone. Nothing is sent anywhere unless a member is signed in (then daily points go to their wing). */
export default function Games() {
  const [tab, setTab] = useState(0);
  const { Game } = GAMES[tab];
  return (
    <div className="lp-games">
      <div role="tablist" aria-label="Games" className="lp-tabs" onKeyDown={(e) => {
        const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!by) return;
        const next = (tab + by + GAMES.length) % GAMES.length;
        setTab(next);
        document.getElementById(`game-${GAMES[next].id}`)?.focus();
      }}>
        {GAMES.map((game, i) => (
          <button key={game.id} id={`game-${game.id}`} type="button" role="tab" aria-selected={i === tab} aria-controls="game-panel" tabIndex={i === tab ? 0 : -1} onClick={() => setTab(i)}>{game.name}</button>
        ))}
      </div>
      <div id="game-panel" role="tabpanel" aria-labelledby={`game-${GAMES[tab].id}`} className="lp-panel"><Game /></div>
    </div>
  );
}
