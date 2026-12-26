'use client';

import { useEffect, useRef } from 'react';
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
const REACTIONS: Liquid[] = [['#ff7d9c', '#c01a4b'], ['#6ddbe3', '#0f7c88'], ['#ff9fb4', '#a31941'], ['#8ce0d2', '#14808c']];

/**
 * The logo as a working flask: the liquid leans with the pointer, and changes colour by itself and on a tap.
 * festive: keeps to the colours of a festival instead.
 */
export default function LiveFlask({ festive }: { festive: Liquid | null }) {
  const mix = useRef<SVGLinearGradientElement>(null);
  const first = festive ?? REACTIONS[0];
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
    // A new colour climbs from the bottom. Fading red into teal would turn grey on the way.
    let reaction = 0, line = 0, climbing = false;
    const stops = Array.from(mix.current?.children ?? []) as SVGStopElement[];
    const paint = (from: Liquid, to: Liquid, at: number) => {
      const set = (i: number, offset: number, colour: string) => { stops[i].setAttribute('offset', String(offset)); stops[i].style.stopColor = colour; };
      set(0, 0, from[0]); set(1, Math.max(0, at - 0.03), from[1]); set(2, at, to[0]); set(3, 1, to[1]);
    };
    const react = () => {
      if (festive || climbing) return;
      reaction += 1;
      line = 1;
      climbing = true;
    };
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

      if (climbing) {
        line = Math.max(0, line - dt / 1.3);
        paint(REACTIONS[(reaction - 1) % REACTIONS.length], REACTIONS[reaction % REACTIONS.length], line);
        climbing = line > 0;
      }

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
      react();
      fizz = 16;
      wait = 0;
      speed += 2.4;
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    seen.observe(svg.current);
    const change = window.setInterval(() => { if (visible && !document.hidden) react(); }, 5000);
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
  }, [festive]);

  return (
    <svg ref={svg} viewBox="60 -40 1240 1500" className="lp-flask" aria-hidden>
      <clipPath id="flask-inside"><circle cx="680" cy="830" r="500" /></clipPath>
      <linearGradient ref={mix} id="flask-liquid" gradientUnits="userSpaceOnUse" x1="0" y1="690" x2="0" y2="1330">
        <stop offset="0" style={{ stopColor: first[0] }} />
        <stop offset="1" style={{ stopColor: first[1] }} />
        <stop offset="1" style={{ stopColor: first[1] }} />
        <stop offset="1" style={{ stopColor: first[1] }} />
      </linearGradient>
      <ellipse cx="680" cy="1412" rx="430" ry="26" fill="#2a0412" opacity="0.5" />
      <path d="M567 90H793V348A500 500 0 1 1 567 348Z" fill="#3b0719" />
      <g clipPath="url(#flask-inside)">
        <path ref={back} d={surface(2, 0, -26)} fill="url(#flask-liquid)" opacity="0.5" />
        <path ref={front} d={surface(0, 0, 0)} fill="url(#flask-liquid)" />
      </g>
      <path d={FLASK.tealLeaf} fill="#8fdde4" />
      <path d={FLASK.limeLeaf} fill="#c9e25a" />
      <g ref={bubbles} fill="#fff" opacity="0.85">
        {Array.from({ length: BUBBLES }, (_, i) => <circle key={i} r="0" />)}
      </g>
      <path d={FLASK.glass} fill="#fff" />
      <path d="M1096 640A456 456 0 0 1 1118 960" fill="none" stroke="#fff" strokeWidth="18" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}
