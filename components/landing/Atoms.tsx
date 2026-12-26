'use client';

import { useEffect, useRef } from 'react';

const COLOURS = [['#ffd3de', '#e8476f', '#8d1236'], ['#d6f7fa', '#3fb0bb', '#0b5963'], ['#f6ffd0', '#b9d948', '#6d8f17'], ['#ffeef2', '#f7a3b8', '#c14a6b'], ['#e4fbfd', '#8fdde4', '#2b8c97']];
type Ball = { x: number; y: number; vx: number; vy: number; r: number; colour: number; life: number };

/** Draws one glossy ball for each colour once. Copying a picture is much less work than drawing it each time. */
function sprites(): HTMLCanvasElement[] {
  return COLOURS.map(([light, main, dark]) => {
    const picture = document.createElement('canvas');
    picture.width = picture.height = 160;
    const pen = picture.getContext('2d')!;
    const fill = pen.createRadialGradient(56, 48, 4, 80, 80, 80);
    fill.addColorStop(0, light);
    fill.addColorStop(0.45, main);
    fill.addColorStop(1, dark);
    pen.fillStyle = fill;
    pen.arc(80, 80, 79, 0, 7);
    pen.fill();
    return picture;
  });
}

/**
 * Coloured atoms that drift, bump, and bond when they are close. They keep away from the pointer, from the words
 * (elements with data-clear) and from the flask. A tap sends a burst out of the flask, or from the tap itself.
 */
export default function Atoms({ count }: { count: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const area = canvas?.parentElement;
    const pen = canvas?.getContext('2d');
    if (!canvas || !area || !pen) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pictures = sprites();
    const flask = area.querySelector<SVGSVGElement>('.lp-flask');
    let width = 0, height = 0, raf = 0, last = 0, visible = true;
    let words: { left: number; right: number; top: number; bottom: number }[] = [];
    let glass: { x: number; y: number; r: number; mouth: number } | null = null;
    let pointer = { x: -999, y: -999 };
    let balls: Ball[] = [];
    let drops: Ball[] = [];

    const measure = () => {
      const box = area.getBoundingClientRect();
      const scale = Math.min(2, window.devicePixelRatio || 1);
      width = box.width;
      height = box.height;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      words = Array.from(area.querySelectorAll('[data-clear]')).map((item) => {
        const r = item.getBoundingClientRect();
        return { left: r.left - box.left - 12, right: r.right - box.left + 12, top: r.top - box.top - 8, bottom: r.bottom - box.top + 8 };
      });
      const m = flask?.getScreenCTM();
      glass = m ? { x: m.a * 680 + m.e - box.left, y: m.d * 830 + m.f - box.top, r: m.a * 600, mouth: m.d * 60 + m.f - box.top } : null;
    };

    const start = () => {
      const small = width < 760;
      const many = small ? Math.ceil(count * 0.55) : count;
      balls = Array.from({ length: many }, (_, i) => {
        const angle = Math.random() * 6.3;
        return { x: Math.random() * width, y: Math.random() * height, vx: Math.cos(angle) * 26, vy: Math.sin(angle) * 26, r: (i % 5 === 0 ? 26 + Math.random() * 14 : 8 + Math.random() * 13) * (height < 300 ? 0.5 : small ? 0.6 : 1), colour: i % COLOURS.length, life: 1 };
      });
    };

    const move = (dt: number) => {
      balls.forEach((a, i) => {
        const push = (x: number, y: number, strength: number) => {
          a.vx += x * strength * dt;
          a.vy += y * strength * dt;
        };
        for (const w of words) {
          if (a.x + a.r < w.left || a.x - a.r > w.right || a.y + a.r < w.top || a.y - a.r > w.bottom) continue;
          // Out through the nearest side that is not the edge of the area.
          const ways = [
            [w.right - a.x, 1, 0, width - w.right], [a.x - w.left, -1, 0, w.left], [a.y - w.top, 0, -1, w.top], [w.bottom - a.y, 0, 1, height - w.bottom],
          ].filter(([, , , room]) => room > a.r * 2).sort((p, q) => p[0] - q[0]);
          if (ways[0]) push(ways[0][1], ways[0][2], 700);
        }
        if (glass) {
          const dx = a.x - glass.x, dy = a.y - glass.y, d = Math.hypot(dx, dy) || 1;
          if (d < glass.r + a.r) push(dx / d, dy / d, 700);
        }
        const px = a.x - pointer.x, py = a.y - pointer.y, p = Math.hypot(px, py) || 1;
        if (p < 150) push(px / p, py / p, (150 - p) * 9);
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = a.r + b.r - d;
          if (over <= 0) continue;
          const x = dx / d, y = dy / d;
          const speed = (b.vx - a.vx) * x + (b.vy - a.vy) * y;
          a.x -= x * over / 2; a.y -= y * over / 2; b.x += x * over / 2; b.y += y * over / 2;
          if (speed < 0) { a.vx += x * speed; a.vy += y * speed; b.vx -= x * speed; b.vy -= y * speed; }
        }
        const speed = Math.hypot(a.vx, a.vy) || 1;
        // Slows down after a push, and never stops.
        const want = speed + ((speed > 34 ? 34 : 24) - speed) * dt * 1.6;
        a.vx *= want / speed; a.vy *= want / speed;
        a.x += a.vx * dt; a.y += a.vy * dt;
        if (a.x < a.r) { a.x = a.r; a.vx = Math.abs(a.vx); }
        if (a.x > width - a.r) { a.x = width - a.r; a.vx = -Math.abs(a.vx); }
        if (a.y < a.r) { a.y = a.r; a.vy = Math.abs(a.vy); }
        if (a.y > height - a.r) { a.y = height - a.r; a.vy = -Math.abs(a.vy); }
      });
      drops.forEach((d) => { d.vy += 620 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt * 0.55; });
      drops = drops.filter((d) => d.life > 0 && d.y < height + 40);
    };

    const draw = () => {
      pen.clearRect(0, 0, width, height);
      pen.lineCap = 'round';
      pen.strokeStyle = '#fff';
      balls.forEach((a, i) => {
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          const gap = Math.hypot(b.x - a.x, b.y - a.y) - a.r - b.r;
          if (gap > 70) continue;
          pen.globalAlpha = Math.min(0.85, (70 - gap) / 50);
          pen.lineWidth = Math.min(a.r, b.r) * 0.45;
          pen.beginPath(); pen.moveTo(a.x, a.y); pen.lineTo(b.x, b.y); pen.stroke();
        }
      });
      for (const b of [...balls, ...drops]) {
        pen.globalAlpha = Math.min(1, b.life * 2);
        pen.drawImage(pictures[b.colour], b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      }
      pen.globalAlpha = 1;
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      move(Math.min(0.04, (now - last) / 1000));
      last = now;
      draw();
    };
    const run = () => {
      cancelAnimationFrame(raf);
      last = performance.now();
      if (!still && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const onMove = (e: PointerEvent) => {
      const box = area.getBoundingClientRect();
      pointer = { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const onLeave = () => { pointer = { x: -999, y: -999 }; };
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest('a, button')) return;
      onMove(e);
      const from = glass ? { x: glass.x, y: glass.mouth } : pointer;
      for (let i = 0; i < 26 && drops.length < 120; i++) {
        drops.push({ x: from.x + (Math.random() - 0.5) * 24, y: from.y, vx: (Math.random() - 0.5) * 420, vy: -160 - Math.random() * 400, r: 4 + Math.random() * 11, colour: i % COLOURS.length, life: 1 });
      }
      if (e.pointerType === 'touch') onLeave();
    };

    measure();
    start();
    for (let i = 0; i < 240; i++) move(1 / 30);
    draw();
    const sizes = new ResizeObserver(() => { measure(); draw(); });
    sizes.observe(area);
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); });
    seen.observe(area);
    if (!still) {
      area.addEventListener('pointermove', onMove, { passive: true });
      area.addEventListener('pointerleave', onLeave);
      area.addEventListener('pointerdown', onDown, { passive: true });
    }
    document.addEventListener('visibilitychange', run);
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      seen.disconnect();
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerleave', onLeave);
      area.removeEventListener('pointerdown', onDown);
      document.removeEventListener('visibilitychange', run);
    };
  }, [count]);

  return <canvas ref={ref} className="lp-atoms" aria-hidden />;
}
