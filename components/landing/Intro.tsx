'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import Powder from '@/components/landing/Powder';
import { SITE_OPENING_KEY as KEY, siteOpening } from '@/lib/site-opening';

/** Runs before the first paint, so someone who opens the page again does not see a flash of the opening. */
const SKIP = `try{if(sessionStorage.getItem('${KEY}'))document.documentElement.setAttribute('data-no-intro','')}catch(e){}`;

/** Letters on the comb: the row, and the column of the first letter. Every second row lies half a cell to the right. */
const WORDS = [
  { text: 'AIChE', row: -1, column: -2, look: 'is-aiche' },
  { text: 'IIChE', row: 0, column: -2, look: 'is-iiche' },
  { text: 'AVVU', row: 1, column: -1, look: 'is-avvu' },
];
/** Enough cells for a tall phone and for a wide screen. The style sheet hides those that lie outside. */
const COLUMNS = 7;
const ROWS = 9;

type Cell = { key: string; look: string; letter?: string; style: CSSProperties };

function makeComb(): Cell[] {
  const cells: Cell[] = [];
  for (let row = -ROWS; row <= ROWS; row++) {
    for (let column = -COLUMNS; column <= COLUMNS; column++) {
      if (Math.abs(row) > 4 && Math.abs(column) > 4) continue; // outside on every screen
      const word = WORDS.find((w) => w.row === row && column >= w.column && column < w.column + w.text.length);
      const x = column + (row % 2 === 0 ? 0.25 : -0.25);
      const y = row * 0.866;
      const far = Math.hypot(x, y);
      // Always the same "random" number for a cell, so that the server and the browser agree.
      const mix = Math.abs(row * 7 + column * 13 + row * column * 3) % 10;
      cells.push({
        key: `${row}/${column}`,
        letter: word?.text[column - word.column],
        look: [word?.look ?? `is-tint${mix % 5}`, Math.abs(row) > 4 && 'is-tall', Math.abs(column) > 4 && 'is-wide'].filter(Boolean).join(' '),
        style: {
          '--x': x,
          '--y': +y.toFixed(3),
          '--in': `${Math.round(word ? 420 + (column - word.column) * 90 + (row + 1) * 260 : far * 70)}ms`,
        } as CSSProperties,
      });
    }
  }
  return cells;
}
const COMB = makeComb();

/**
 * The opening of the website: a honeycomb that spells the names. A wind then blows it away as coloured powder and shows
 * the page. The comb is made with CSS only, so it always ends, even when the scripts are slow; only the powder needs
 * them. It is shown once in a visit and each time someone comes back from the portal. A tap or a key ends it early.
 */
export default function Intro() {
  const [show] = useState(() => !siteOpening.played);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    siteOpening.played = true;
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {}
    const skip = () => setSkipped(true);
    window.addEventListener('keydown', skip, { once: true });
    window.addEventListener('pointerdown', skip, { once: true });
    window.addEventListener('wheel', skip, { once: true, passive: true });
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('wheel', skip);
    };
  }, []);

  if (!show) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SKIP }} />
      <div className={`lp-opening ${skipped ? 'is-skipped' : ''}`} aria-hidden>
        <div className="lp-opening-cover" />
        <div className="lp-comb">
          <div className="lp-comb-light" />
          {COMB.map((cell) => (
            <div key={cell.key} className={`lp-cell ${cell.look}`} style={cell.style}><b>{cell.letter && <i>{cell.letter}</i>}</b></div>
          ))}
        </div>
        <Powder words={WORDS} />
      </div>
    </>
  );
}
