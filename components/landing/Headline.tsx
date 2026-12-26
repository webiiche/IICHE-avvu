'use client';

import { useEffect, useRef } from 'react';

/** The big words. Every letter widens when the pointer comes near, like a gas that warms up. */
export default function Headline({ lines }: { lines: string[] }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const area = ref.current?.closest<HTMLElement>('.lp-hero');
    const letters = Array.from(ref.current?.querySelectorAll<HTMLElement>('i') ?? []);
    if (!area || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let at = { x: 0, y: 0 };
    const paint = () => {
      raf = 0;
      const boxes = letters.map((letter) => letter.getBoundingClientRect());
      boxes.forEach((box, i) => {
        const near = Math.max(0, 1 - Math.hypot(at.x - box.left - box.width / 2, (at.y - box.top - box.height / 2) * 1.3) / 260);
        letters[i].style.fontStretch = near ? `${Math.round(118 - 40 * (1 - near) * Math.min(1, near * 4) + 32 * near)}%` : '';
      });
    };
    const onMove = (e: PointerEvent) => {
      at = { x: e.clientX, y: e.clientY };
      raf ||= requestAnimationFrame(paint);
    };
    const onLeave = () => {
      at = { x: -9999, y: -9999 };
      raf ||= requestAnimationFrame(paint);
    };
    area.addEventListener('pointermove', onMove, { passive: true });
    area.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerleave', onLeave);
    };
  }, []);
  return (
    <h1 ref={ref} aria-label={lines.join(' ')}>
      {lines.map((line, i) => (
        <span key={line} aria-hidden>
          {[...line].map((letter, j) => <i key={j} style={{ animationDelay: `calc(var(--wait, 0ms) + ${i * 130 + j * 40}ms)` }}>{letter}</i>)}
        </span>
      ))}
    </h1>
  );
}
