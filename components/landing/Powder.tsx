'use client';

import { useEffect, useRef } from 'react';

type Word = { text: string; row: number; column: number; look: string };

// The same times as .lp-comb in landing.css, in milliseconds.
const START = 2300;
const SWEEP = 1800;
const END = 4900;

const WORD_COLOURS: Record<string, string[]> = {
  'is-aiche': ['#ff4f7b', '#f2384f', '#ffc2d2', '#b0104f'],
  'is-iiche': ['#38a3f5', '#4fd8e8', '#c4ecff', '#4338ca'],
  'is-avvu': ['#ffd43b', '#ff9f1f', '#fff3b0', '#ff8a1f'],
};
const COMB_COLOURS = ['#6d28d9', '#8a4bff', '#e0218a', '#38a3f5', '#3b1a86', '#ff8a1f'];

type Grain = { x: number; y: number; at: number; life: number; size: number; wind: number; lift: number; turn: number; colour: string };

/** The powder that the benzene rings turn into. Where a grain is follows from the time alone, so slow devices skip and do not lag. */
export default function Powder({ words }: { words: Word[] }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const opening = canvas?.closest<HTMLElement>('.lp-opening');
    const pen = canvas?.getContext('2d');
    if (!canvas || !opening || !pen || getComputedStyle(opening).display === 'none') return;
    const width = opening.clientWidth;
    const height = opening.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = width * scale;
    canvas.height = height * scale;
    pen.scale(scale, scale);

    const cell = Math.min(width * 0.17, height * 0.2);
    const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
    const grain = (x: number, y: number, colour: string, big: number): Grain => ({
      x,
      y,
      colour,
      // The edge of the comb passes here at this time.
      at: START + SWEEP * (x / width + 0.5) / 2 + (Math.random() - 0.62) * 260,
      life: 650 + Math.random() * 900,
      size: big * (0.6 + Math.random() * Math.random() * 2.2),
      wind: cell * (0.6 + Math.random() * 2.4),
      lift: cell * (Math.random() * 1.5 - 0.35),
      turn: Math.random() * 6.3,
    });

    const grains: Grain[] = [];
    const puffs: Grain[] = [];
    for (const word of words) {
      for (let i = 0; i < word.text.length; i++) {
        const cx = width / 2 + cell * (word.column + i + (word.row % 2 === 0 ? 0.25 : -0.25));
        const cy = height / 2 + cell * word.row * 0.866;
        const spot = () => [cx + (Math.random() - 0.5) * cell, cy + (Math.random() - 0.5) * cell * 0.9] as const;
        for (let n = 0; n < 300; n++) grains.push(grain(...spot(), any(WORD_COLOURS[word.look]), 1.5));
        // The bonds of the ring: white, along its six sides.
        for (let n = 0; n < 140; n++) {
          const side = Math.floor(Math.random() * 6);
          const part = Math.random();
          const at = (turn: (angle: number) => number) => cell * 0.49 * (turn((side * Math.PI) / 3) * (1 - part) + turn(((side + 1) * Math.PI) / 3) * part);
          grains.push(grain(cx + at(Math.sin), cy - at(Math.cos), '#ffffff', 1.6));
        }
        for (let n = 0; n < 3; n++) puffs.push(grain(...spot(), WORD_COLOURS[word.look][n % 2], cell * 0.3));
      }
    }
    const rest = Math.min(5000, Math.round((width * height) / 150));
    for (let n = 0; n < rest; n++) grains.push(grain(Math.random() * width, Math.random() * height, any(COMB_COLOURS), 1.3));
    for (let n = 0; n < 26; n++) puffs.push(grain(Math.random() * width, Math.random() * height, any(COMB_COLOURS), cell * 0.38));
    grains.sort((a, b) => (a.colour < b.colour ? -1 : 1)); // changing the colour is the slow part

    // One soft cloud for each colour, drawn once.
    const clouds = new Map<string, HTMLCanvasElement>();
    for (const { colour } of puffs) {
      if (clouds.has(colour)) continue;
      const cloud = document.createElement('canvas');
      cloud.width = cloud.height = 64;
      const soft = cloud.getContext('2d')!;
      const fade = soft.createRadialGradient(32, 32, 0, 32, 32, 32);
      fade.addColorStop(0, colour);
      fade.addColorStop(1, `${colour}00`);
      soft.fillStyle = fade;
      soft.fillRect(0, 0, 64, 64);
      clouds.set(colour, cloud);
    }

    const place = (g: Grain, age: number) => {
      const t = age / 1000;
      return [
        g.x + g.wind * (t * 0.7 + t * t * 1.5) + Math.sin(g.turn + t * 5) * cell * 0.07 * t,
        g.y - g.lift * t * (0.5 + t) + Math.cos(g.turn + t * 4 + g.x * 0.01) * cell * 0.16 * t,
      ] as const;
    };

    // The clock of the comb, so that both always agree.
    const clock = opening.getAnimations?.()[0];
    const born = performance.now();
    let raf = 0;
    const draw = () => {
      const now = Number(clock?.currentTime ?? performance.now() - born);
      if (now > END || getComputedStyle(opening).visibility === 'hidden') return;
      raf = requestAnimationFrame(draw);
      if (now < START - 100) return;
      pen.clearRect(0, 0, width, height);
      for (const puff of puffs) {
        const part = (now - puff.at) / (puff.life * 1.2);
        if (part <= 0 || part >= 1) continue;
        const [x, y] = place(puff, (now - puff.at) * 0.7);
        const size = puff.size * (1.2 + part * 2.2);
        pen.globalAlpha = 0.5 * Math.min(1, part * 5) * (1 - part);
        pen.drawImage(clouds.get(puff.colour)!, x - size, y - size, size * 2, size * 2);
      }
      pen.globalAlpha = 1;
      let colour = '';
      for (const g of grains) {
        const part = (now - g.at) / g.life;
        if (part <= 0 || part >= 1) continue;
        if (g.colour !== colour) pen.fillStyle = colour = g.colour;
        const [x, y] = place(g, now - g.at);
        const size = g.size * (1 - part * part);
        pen.fillRect(x, y, size, size);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [words]);

  return <canvas ref={ref} className="lp-powder" />;
}
