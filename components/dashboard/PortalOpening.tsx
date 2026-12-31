'use client';

import { useEffect, useRef, useState } from 'react';
import FlaskMark from '@/components/landing/FlaskMark';
import { danceNow } from '@/lib/portal-dance';
import { PORTAL_OPENING_KEY as KEY, portalOpening, replayPortalDoors } from '@/lib/portal-opening';

/**
 * Runs before the first paint. The doors stay away only when someone is already inside: they refresh the page, go back
 * to it, or come from another page of the portal. A page that the phone had closed to save memory counts as opened again.
 */
const SKIP = `try{var n=performance.getEntriesByType('navigation')[0],r=document.referrer,o=location.origin;if(sessionStorage.getItem('${KEY}')&&!document.wasDiscarded&&((n&&n.type!=='navigate')||(r.indexOf(o+'/')===0&&/^\\/(dashboard|chat|meet|profile)(\\/|\\?|$)/.test(r.slice(o.length)))))document.documentElement.setAttribute('data-no-doors','')}catch(e){}`;

/** An app that was in the background for this long is opened again, although it never closed. */
const AWAY = 30 * 60_000;

/** The key has turned and the bars are out (app/portal-look.css). The doors do not open before. */
const KEY_DONE = 1400;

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
        <linearGradient id="po-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0b8" /><stop offset="0.4" stopColor="#f2b632" /><stop offset="0.7" stopColor="#a86a10" /><stop offset="1" stopColor="#ffd97a" />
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
      {/* Where the key goes in, and the channel it comes up through */}
      <path d="M140 385h120v600H140Z" fill="#0d0a24" stroke="#8c9ab2" strokeWidth="5" />
      <path d="M158 362h84l10 46H148Z" fill="url(#po-brass)" stroke="#5b3a08" strokeWidth="2" />
      <path d="M184 398h32v10h-32Z" fill="#1c1206" />
    </svg>
  );
}

/**
 * The opening of the portal: two steel doors with the two logos on their lock. A key goes in and
 * turns, the lock fills with pressure and spins, and the doors part. The portal loads behind it. It is made with CSS
 * only, so it always ends. It is shown each time someone opens the portal, also when
 * they are still logged in. A tap or a key ends it early. Then the page dances (lib/portal-dance.ts).
 */
export default function PortalOpening() {
  /** Which showing this is. 0: none. */
  const [run, setRun] = useState(() => (portalOpening.played ? 0 : 1));
  const [skipped, setSkipped] = useState(false);
  const [joke, setJoke] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const dance = () => {
    const end = danceNow();
    if (!end) return;
    setJoke(true);
    // A little longer than the dance, to finish reading.
    void end.then((stopped) => window.setTimeout(() => setJoke(false), stopped ? 0 : 1800));
  };

  useEffect(() => {
    portalOpening.played = true;
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {}
    const skip = () => setSkipped(true);
    window.addEventListener('keydown', skip, { once: true });
    return () => window.removeEventListener('keydown', skip);
  }, [run]);

  // The key takes as long as the page needs: the doors open once its loading screen is gone, at the latest when the CSS says.
  useEffect(() => {
    const doors = box.current;
    if (!doors) return;
    const timer = window.setInterval(() => {
      const shown = Number(doors.getAnimations?.()[0]?.currentTime ?? KEY_DONE);
      if (shown < KEY_DONE || document.querySelector('.pl-root')) return;
      window.clearInterval(timer);
      if (shown < 4000) doors.style.setProperty('--open', `${Math.round(shown)}ms`);
    }, 50);
    return () => window.clearInterval(timer);
  }, [run]);

  useEffect(() => {
    let left = 0;
    const onChange = () => {
      if (document.hidden) {
        left = Date.now();
      } else if (left && Date.now() - left > AWAY && !document.querySelector('dialog[open]')) {
        replayPortalDoors();
        setSkipped(false);
        setRun((before) => before + 1);
      }
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  if (!run) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SKIP }} />
      <div key={run} ref={box} className={`portal-opening ${skipped ? 'is-skipped' : ''}`} onPointerDown={() => setSkipped(true)} onAnimationEnd={(e) => e.target === e.currentTarget && dance()} aria-hidden>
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
        <div className="po-key">
          <svg viewBox="0 0 100 250">
            <path fillRule="evenodd" fill="url(#po-brass)" stroke="#5b3a08" strokeWidth="2.5" strokeLinejoin="round"
              d="M43 6q7-6 14 0V22H76V38H66V48H80V66H57V136H64V150H57V160a44 44 0 1 1-14 0V150H36V136H43ZM50 178a24 24 0 1 0 .1 0Z" />
            <path d="M47 14V150" stroke="#fff6d6" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
          </svg>
        </div>
        {[12, 34, 58, 82].map((top) => <span key={top} className="po-steam" style={{ top: `${top}%` }} />)}
      </div>
      {joke && (
        <p className="po-joke" role="status">
          Realizing it’s actually <strong>202<b>6</b>-202<b>7</b></strong> this year
        </p>
      )}
    </>
  );
}
