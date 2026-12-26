'use client';

import { useEffect, useState } from 'react';
import FlaskMark from '@/components/landing/FlaskMark';

const KEY = 'portal-opening-seen';
let played = false;

/** Runs before the first paint, so someone who opens another page does not see a flash of the doors. */
const SKIP = `try{if(sessionStorage.getItem('${KEY}'))document.documentElement.setAttribute('data-no-doors','')}catch(e){}`;

const BOLTS = Array.from({ length: 16 }, (_, i) => {
  const angle = ((i + 0.5) * Math.PI) / 8;
  return { x: +(200 + Math.cos(angle) * 183).toFixed(1), y: +(200 + Math.sin(angle) * 183).toFixed(1) };
});

/** The round lock. Each door draws all of it and shows its own half, so that it splits when they part. */
function Lock() {
  return (
    <svg viewBox="0 0 400 400" className="po-lock">
      <defs>
        <linearGradient id="po-steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c9d3e3" /><stop offset="0.35" stopColor="#6b788f" /><stop offset="0.6" stopColor="#aab6ca" /><stop offset="1" stopColor="#3a4459" />
        </linearGradient>
        <linearGradient id="po-gauge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff4f7b" /><stop offset="0.45" stopColor="#ff9f1f" /><stop offset="0.6" stopColor="#8a4bff" /><stop offset="1" stopColor="#38a3f5" />
        </linearGradient>
        <radialGradient id="po-well"><stop offset="0" stopColor="#2c2462" /><stop offset="1" stopColor="#0d0a24" /></radialGradient>
      </defs>
      <circle cx="200" cy="200" r="198" fill="url(#po-steel)" />
      {BOLTS.map(({ x, y }) => (
        <g key={x + '/' + y}><circle cx={x} cy={y} r="8" fill="#2a3346" /><circle cx={x - 1.5} cy={y - 1.5} r="5.5" fill="#d5deec" /></g>
      ))}
      <circle cx="200" cy="200" r="166" fill="#1a2132" />
      <g className="po-wheel">
        <circle cx="200" cy="200" r="153" fill="none" stroke="url(#po-steel)" strokeWidth="14" />
        <circle cx="200" cy="200" r="160" fill="none" stroke="#8c9ab2" strokeWidth="12" strokeDasharray="21 20.888" />
      </g>
      <circle cx="200" cy="200" r="134" fill="none" stroke="#0b0f1a" strokeWidth="14" />
      <circle cx="200" cy="200" r="134" fill="none" stroke="url(#po-gauge)" strokeWidth="8" pathLength="100" strokeDasharray="100" transform="rotate(-90 200 200)" className="po-gauge" />
      <circle cx="200" cy="200" r="122" fill="url(#po-well)" stroke="#6b788f" strokeWidth="3" />
    </svg>
  );
}

/**
 * The opening of the portal: two steel doors with the two logos on their lock. The lock fills with pressure, turns, and
 * the doors part. The portal loads behind it. It is made with CSS only, so it always ends. It is shown once in a
 * visit, and a tap or a key ends it early.
 */
export default function PortalOpening() {
  const [show] = useState(() => !played);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    played = true;
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {}
    const skip = () => setSkipped(true);
    window.addEventListener('keydown', skip, { once: true });
    return () => window.removeEventListener('keydown', skip);
  }, []);

  if (!show) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SKIP }} />
      <div className={`portal-opening ${skipped ? 'is-skipped' : ''}`} onPointerDown={() => setSkipped(true)} aria-hidden>
        <div className="po-door is-left">
          <span className="po-pipe" /><span className="po-bar" /><span className="po-bar" />
          <Lock />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/aiche-mark.svg" alt="" className="po-logo" />
          <b>AIChE</b>
        </div>
        <div className="po-door is-right">
          <span className="po-pipe" /><span className="po-bar" /><span className="po-bar" />
          <Lock />
          <FlaskMark className="po-logo" />
          <b>IIChE</b>
        </div>
        {[12, 34, 58, 82].map((top) => <span key={top} className="po-steam" style={{ top: `${top}%` }} />)}
      </div>
    </>
  );
}
