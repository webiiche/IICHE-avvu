'use client';

import { useEffect, useState } from 'react';

const KEY = 'site-intro-seen';
let played = false;

/** Runs before the first paint, so someone who opens the page again does not see a flash of the opening. */
const SKIP = `try{if(sessionStorage.getItem('${KEY}'))document.documentElement.setAttribute('data-no-intro','')}catch(e){}`;

/**
 * The opening of the website: the two societies on two halves, which slide apart. It is made with CSS only, so it
 * always ends, even when the scripts are slow. It is shown once in a visit, and a tap or a key ends it early.
 */
export default function Intro() {
  const [show] = useState(() => !played);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    played = true;
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {}
    const skip = () => setSkipped(true);
    window.addEventListener('keydown', skip, { once: true });
    window.addEventListener('wheel', skip, { once: true, passive: true });
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('wheel', skip);
    };
  }, []);

  if (!show) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SKIP }} />
      <div className={`lp-opening ${skipped ? 'is-skipped' : ''}`} onPointerDown={() => setSkipped(true)} aria-hidden>
        <div className="lp-half is-aiche"><b>AIChE</b></div>
        <div className="lp-half is-iiche">
          <b>IIChE</b>
          <p><strong>Amrita Vishwa Vidyapeetham, Coimbatore</strong><span>Student chapter since 2023</span></p>
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 58L100 42" /></svg>
      </div>
    </>
  );
}
