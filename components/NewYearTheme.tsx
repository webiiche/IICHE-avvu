'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { hasSnow, hasSnowPile, isTyping } from '@/lib/new-year-theme';
import {
  SNOW_COLUMN,
  createPile,
  landFlake,
  pileHeightAt,
  resizePile,
  settlePile,
  sweepPile,
} from '@/lib/snow-pile';

type Point = { x: number; y: number };
type Flake = Point & { r: number; speed: number; sway: number; phase: number };
type Chunk = Point & { r: number; vx: number; vy: number };

/**
 * Snow for the New Year theme (colours: app/new-year-theme.css). It falls, piles up along the
 * bottom of the screen, and is wiped away with a finger or the mouse. The canvas never takes
 * clicks, and stays under menus and pop-ups.
 */
function startSnow(canPile: () => boolean): () => void {
  const canvas = document.createElement('canvas');
  canvas.id = 'new-year-snow';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  document.body.appendChild(canvas);

  let width = 0;
  let height = 0;
  let depth = 0;
  let brush = 0;
  let pile = createPile(0);
  let flakes: Flake[] = [];
  let chunks: Chunk[] = [];
  let snowFill: CanvasGradient | string = '#ffffff';

  const newFlake = (y: number): Flake => ({
    x: Math.random() * width,
    y,
    r: Math.random() * 1.8 + 0.8,
    speed: Math.random() * 40 + 28,
    sway: Math.random() * 14 + 4,
    phase: Math.random() * Math.PI * 2,
  });

  const resize = () => {
    const newWidth = window.innerWidth;
    const phone = newWidth < 640;
    height = window.innerHeight;
    if (newWidth !== width) {
      pile = width ? resizePile(pile, newWidth) : createPile(newWidth);
      width = newWidth;
      flakes = Array.from({ length: phone ? 32 : 70 }, () => newFlake(Math.random() * height));
    }
    depth = phone ? 36 : 58;
    brush = phone ? 34 : 30;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    snowFill = ctx.createLinearGradient(0, height - depth, 0, height);
    snowFill.addColorStop(0, '#ffffff');
    snowFill.addColorStop(1, '#c3d3f2');
  };
  resize();

  const sweep = (from: Point, to: Point) => {
    const removed = sweepPile(pile, from, to, height, brush);
    if (removed < 1) return;
    const count = Math.min(14, Math.ceil(removed / 25), 180 - chunks.length);
    for (let i = 0; i < count; i++) {
      const t = Math.random();
      chunks.push({
        x: from.x + (to.x - from.x) * t + (Math.random() - 0.5) * brush,
        y: height - Math.random() * depth,
        r: Math.random() * 2.6 + 1,
        vx: Math.max(-260, Math.min(260, (to.x - from.x) * 7)) + (Math.random() - 0.5) * 120,
        vy: -Math.random() * 190 - 50,
      });
    }
  };

  // Touch events keep coming while the page scrolls; pointer events stop then.
  let last: Point | null = null;
  const moveTo = (x: number, y: number) => {
    const next = { x, y };
    sweep(last ?? next, next);
    last = next;
  };
  const onMouse = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') moveTo(e.clientX, e.clientY);
  };
  const onTouch = (e: TouchEvent) => {
    if (e.type === 'touchstart') last = null;
    const touch = e.touches[0];
    if (touch) moveTo(touch.clientX, touch.clientY);
  };
  const forget = () => {
    last = null;
  };
  const listen = { passive: true };
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onMouse, listen);
  window.addEventListener('touchstart', onTouch, listen);
  window.addEventListener('touchmove', onTouch, listen);
  document.documentElement.addEventListener('mouseleave', forget);

  const drawPile = () => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height - pile[0]);
    for (let i = 1; i < pile.length; i++) {
      const x = (i - 1) * SNOW_COLUMN;
      ctx.quadraticCurveTo(x, height - pile[i - 1], x + SNOW_COLUMN / 2, height - (pile[i - 1] + pile[i]) / 2);
    }
    ctx.lineTo(width, height - pile[pile.length - 1]);
    ctx.lineTo(width, height);
    ctx.fillStyle = snowFill;
    ctx.fill();
  };

  let raf = 0;
  let lastDraw = 0;
  const loop = (time: number) => {
    raf = requestAnimationFrame(loop);
    // About 30 frames a second is enough for snow and halves the drawing work.
    if (time - lastDraw < 30) return;
    const dt = Math.min(0.1, (time - lastDraw) / 1000);
    lastDraw = time;

    // Lying snow melts while someone types, so it never hides what they write.
    const piling = canPile() && !isTyping();
    if (!piling) {
      const melt = Math.exp(-dt * 5);
      for (let i = 0; i < pile.length; i++) pile[i] = pile[i] < 0.3 ? 0 : pile[i] * melt;
    }
    settlePile(pile);

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath();
    for (let i = 0; i < flakes.length; i++) {
      const flake = flakes[i];
      flake.y += flake.speed * dt;
      const x = flake.x + Math.sin(time / 1400 + flake.phase) * flake.sway;
      if (flake.y >= height - pileHeightAt(pile, x)) {
        if (piling) landFlake(pile, x, flake.r * 1.7, depth);
        flakes[i] = newFlake(-6);
        continue;
      }
      ctx.moveTo(x + flake.r, flake.y);
      ctx.arc(x, flake.y, flake.r, 0, Math.PI * 2);
    }
    ctx.fill();

    drawPile();

    if (chunks.length) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (const chunk of chunks) {
        chunk.vy += 620 * dt;
        chunk.x += chunk.vx * dt;
        chunk.y += chunk.vy * dt;
        ctx.moveTo(chunk.x + chunk.r, chunk.y);
        ctx.arc(chunk.x, chunk.y, chunk.r, 0, Math.PI * 2);
      }
      ctx.fill();
      chunks = chunks.filter((chunk) => chunk.y < height + 6);
    }
  };
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onMouse);
    window.removeEventListener('touchstart', onTouch);
    window.removeEventListener('touchmove', onTouch);
    document.documentElement.removeEventListener('mouseleave', forget);
    canvas.remove();
  };
}

export default function NewYearTheme() {
  const pathname = usePathname();
  const [snow, setSnow] = useState(false);
  const pileAllowed = useRef(false);

  // Signing in or out always ends on another page, so checking on every page change is enough.
  useEffect(() => {
    const path = pathname || '/';
    pileAllowed.current = hasSnowPile(path);
    setSnow(window.applyPortalTheme?.() === 'new-year' && hasSnow(path));
  }, [pathname]);

  useEffect(() => {
    if (!snow || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    return startSnow(() => pileAllowed.current);
  }, [snow]);

  return null;
}
