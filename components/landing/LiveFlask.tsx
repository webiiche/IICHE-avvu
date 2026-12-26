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

/** The logo as a working flask: the liquid leans with the pointer, and a tap makes it fizz. */
export default function LiveFlask({ liquid }: { liquid: string }) {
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
    const onDown = () => {
      fizz = 16;
      wait = 0;
      speed += 2.4;
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    seen.observe(svg.current);
    area.addEventListener('pointermove', onMove, { passive: true });
    area.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('visibilitychange', run);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerdown', onDown);
      document.removeEventListener('visibilitychange', run);
    };
  }, []);

  return (
    <svg ref={svg} viewBox="60 -40 1240 1500" className="lp-flask" aria-hidden>
      <clipPath id="flask-inside"><circle cx="680" cy="830" r="500" /></clipPath>
      <ellipse cx="680" cy="1412" rx="430" ry="26" fill="#9dbd2c" />
      <path d="M560 90H800V360H560Z" fill="#f4fbdc" />
      <circle cx="680" cy="830" r="500" fill="#f4fbdc" />
      <g clipPath="url(#flask-inside)">
        <path ref={back} d={surface(2, 0, -26)} fill={liquid} opacity="0.45" />
        <path ref={front} d={surface(0, 0, 0)} fill={liquid} />
      </g>
      <path d={FLASK.tealLeaf} fill="#4fb9c2" />
      <path d={FLASK.limeLeaf} fill="#c8e64b" />
      <g ref={bubbles} fill="#fff" opacity="0.85">
        {Array.from({ length: BUBBLES }, (_, i) => <circle key={i} r="0" />)}
      </g>
      <path d={FLASK.glass} fill="#042b2d" />
      <path d="M1096 640A456 456 0 0 1 1118 960" fill="none" stroke="#fff" strokeWidth="22" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}
