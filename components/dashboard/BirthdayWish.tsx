'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { isTyping } from '@/lib/new-year-theme';
import { istDayKey } from '@/lib/portal-date';

const COLOURS = ['#ec4899', '#facc15', '#38bdf8', '#a855f7', '#22c55e', '#f97316'];
const BALLOONS = Array.from({ length: 12 }, (_, i) => ({
  colour: COLOURS[i % COLOURS.length],
  left: `calc(${(i * 100) / 12}% + 4px)`,
  seconds: 9 + ((i * 5) % 7),
  delay: (i * 7) % 10,
}));

/** Balloons and a wish by name on the member's own birthday, until they click Thank you (styles: app/festival-theme.css). */
export default function BirthdayWish({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const key = `portal-birthday-wish:${id}`;

  useEffect(() => {
    try {
      if (localStorage.getItem(key) === istDayKey(new Date()).slice(0, 4)) return;
    } catch {}
    // Lets other pop-ups go first, and never takes the next key press of someone typing.
    const timer = window.setInterval(() => {
      if (document.hidden || isTyping() || document.querySelector('[aria-modal="true"]')) return;
      window.clearInterval(timer);
      setOpen(true);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [key]);

  if (!open) return null;

  const close = () => {
    try {
      localStorage.setItem(key, istDayKey(new Date()).slice(0, 4));
    } catch {}
    setOpen(false);
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="birthday-title" className="birthday-wish">
      {BALLOONS.map(({ colour, left, seconds, delay }, i) => (
        <svg key={i} viewBox="0 0 64 170" aria-hidden className="birthday-balloon" style={{ left, animationDuration: `${seconds}s`, animationDelay: `${delay}s` }}>
          <path d="M32 82C24 105 40 125 32 168" fill="none" stroke="#fff" strokeOpacity=".6" />
          <path d="M32 2C50 2 62 17 62 36C62 56 46 74 32 76C18 74 2 56 2 36C2 17 14 2 32 2ZM26 83L32 75L38 83Z" fill={colour} />
          <ellipse cx="20" cy="24" rx="6" ry="10" fill="#fff" opacity=".45" transform="rotate(25 20 24)" />
        </svg>
      ))}
      <div className="birthday-card">
        <div className="text-6xl" aria-hidden>🎂</div>
        <p id="birthday-title" className="birthday-title">Happy Birthday,<span>{name}!</span></p>
        <p className="birthday-text">Wishing you a wonderful day and a great year ahead, from everyone at AIChE and IIChE AVVU SC.</p>
        <button type="button" autoFocus onClick={close} className="birthday-button">Thank you</button>
      </div>
    </div>,
    document.body,
  );
}
