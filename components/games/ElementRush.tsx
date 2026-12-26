'use client';

import { useEffect, useState } from 'react';
import { useBest } from '@/hooks/useBest';
import { elementRound, type Round } from '@/lib/elements';

const RUSH_SECONDS = 60;

export default function ElementRush() {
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
          {round && <h3 role="status">{score} right{score > 0 && score >= best ? ', your best so far!' : ''}</h3>}
          <button type="button" className="lp-button" onClick={start}>{round ? 'Play again' : 'Start'}</button>
        </div>
      )}
    </div>
  );
}
