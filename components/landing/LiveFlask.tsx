'use client';

import { useEffect, useRef, useState } from 'react';
import { FLASK } from '@/components/landing/FlaskMark';

const BUBBLES = 18;
const LEVEL = 720;

/** The surface of the liquid, from the left wall to the right one. */
function surface(time: number, tilt: number, lift: number): string {
  let path = '';
  for (let x = 160; x <= 1200; x += 40) {
    const wave = Math.sin(x / 150 + time * 1.7) * 13 + Math.sin(x / 83 - time * 2.3) * 6;
    path += `${path ? 'L' : 'M'}${x} ${(LEVEL + lift + wave * (1 + Math.abs(tilt) * 2) + ((x - 680) / 520) * tilt * 170).toFixed(1)}`;
  }
  return `${path}V1400H160Z`;
}

/** Top and bottom colour of the liquid. */
export type Liquid = [string, string];
// Neighbours are close on the colour wheel, so a change never passes through grey.
const REACTIONS: Liquid[] = [['#ff8a3d', '#ff2e7e'], ['#ff6fb5', '#8b2cf5'], ['#4fe3ff', '#9a6bff'], ['#ff8fd0', '#ff2e7e']];

/**
 * The logo as a working flask: the liquid leans with the pointer, and changes colour by itself and on a tap.
 * festive: keeps to the colours of a festival instead.
 */
export default function LiveFlask({ festive }: { festive: Liquid | null }) {
  const [reaction, setReaction] = useState(0);
  const liquid = festive ?? REACTIONS[reaction % REACTIONS.length];
  const svg = useRef<SVGSVGElement>(null);
  const front = useRef<SVGPathElement>(null);
  const back = useRef<SVGPathElement>(null);
  const bubbles = useRef<SVGGElement>(null);

  useEffect(() => {
    const area = svg.current?.closest<HTMLElement>('.lp-hero');
    const dots = Array.from(bubbles.current?.children ?? []) as SVGCircleElement[];
    if (!area || !svg.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let aim = 0, tilt = 0, speed = 0, time = 0, last = 0, raf = 0, fizz = 0, wait = 0;
    let visible = true;
    const live = dots.map(() => ({ x: 0, y: -1, r: 0, sway: 0 }));

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      // A spring, so the liquid swings past level and settles.
      speed += ((aim - tilt) * 26 - speed * 2.6) * dt;
      tilt += speed * dt;
      aim *= 1 - dt * 0.8;
      front.current?.setAttribute('d', surface(time, tilt, 0));
      back.current?.setAttribute('d', surface(time * 0.8 + 2, tilt * 0.7, -26));

      wait -= dt;
      if (wait <= 0) {
        const free = live.find((b) => b.y < 0);
        if (free) Object.assign(free, { x: 520 + Math.random() * 320, y: 1230, r: 9 + Math.random() * 19, sway: Math.random() * 6 });
        wait = fizz > 0 ? 0.05 : 0.7;
        fizz -= 1;
      }
      live.forEach((b, i) => {
        if (b.y < 0) return;
        b.y -= (150 + b.r * 7) * dt;
        // Bubbles gather towards the neck before they leave through it.
        if (b.y < 560) b.x += (680 + (b.sway - 3) * 20 - b.x) * dt * 3;
        if (b.y < -40) b.y = -1;
        dots[i].setAttribute('cx', String(b.x + Math.sin(time * 2.4 + b.sway) * 12));
        dots[i].setAttribute('cy', String(b.y));
        dots[i].setAttribute('r', String(b.y < 0 ? 0 : b.r * Math.min(1, (b.y + 40) / 160)));
      });
    };
    const run = () => {
      cancelAnimationFrame(raf);
      last = performance.now();
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const onMove = (e: PointerEvent) => {
      aim = Math.max(-1, Math.min(1, aim + e.movementX / 260));
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest('a, button')) return;
      setReaction((n) => n + 1);
      fizz = 16;
      wait = 0;
      speed += 2.4;
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    seen.observe(svg.current);
    const change = window.setInterval(() => { if (visible && !document.hidden) setReaction((n) => n + 1); }, 5000);
    area.addEventListener('pointermove', onMove, { passive: true });
    area.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('visibilitychange', run);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(change);
      seen.disconnect();
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerdown', onDown);
      document.removeEventListener('visibilitychange', run);
    };
  }, []);

  return (
    <svg ref={svg} viewBox="60 -40 1240 1500" className="lp-flask" aria-hidden>
      <clipPath id="flask-inside"><circle cx="680" cy="830" r="500" /></clipPath>
      <linearGradient id="flask-liquid" x1="0" y1="0" x2="0" y2="1">
        <stop style={{ stopColor: liquid[0] }} />
        <stop offset="0.75" style={{ stopColor: liquid[1] }} />
      </linearGradient>
      <ellipse cx="680" cy="1412" rx="430" ry="26" fill="#160b45" opacity="0.45" />
      <path d="M567 90H793V340H567Z" fill="#4a3cf0" />
      <circle cx="680" cy="830" r="500" fill="#4a3cf0" />
      <g clipPath="url(#flask-inside)">
        <path ref={back} d={surface(2, 0, -26)} fill="url(#flask-liquid)" opacity="0.5" />
        <path ref={front} d={surface(0, 0, 0)} fill="url(#flask-liquid)" />
      </g>
      <path d={FLASK.tealLeaf} fill="#ffd23f" />
      <path d={FLASK.limeLeaf} fill="#fff" />
      <g ref={bubbles} fill="#fff" opacity="0.85">
        {Array.from({ length: BUBBLES }, (_, i) => <circle key={i} r="0" />)}
      </g>
      <path d={FLASK.glass} fill="#fff" />
      <path d="M1096 640A456 456 0 0 1 1118 960" fill="none" stroke="#fff" strokeWidth="18" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}
