'use client';

import { useEffect, useRef, useState } from 'react';
import { useBest } from '@/hooks/useBest';
import { LIMIT, SAFE, START, step, type Reactor } from '@/lib/reactor';

export default function Runaway() {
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
        <p>This reaction gives off heat, and the hotter it gets, the faster it goes. Hold the cooling valve open to keep it between {SAFE.low} and {SAFE.high} °C.</p>
        {best > 0 && <p>Your best: <strong>{best} points</strong></p>}
      </div>
      <div>
        <svg viewBox="0 0 360 190" className="lp-reactor" role="img" aria-label={`Reactor at ${Math.round(temperature)} °C`}>
          <rect x="104" y="16" width="152" height="160" rx="42" fill="none" stroke={held && running ? '#38bdf8' : '#5b5779'} strokeWidth="8" />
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
                <h3>{now.ended === 'hot' ? 'Thermal runaway!' : 'The reaction went cold'}</h3>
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
