'use client';

import { useEffect, useRef } from 'react';

type Point = { x: number; y: number; z: number };
/** One shape that an electron cloud can have. `wave` is the size of the wave there: the cloud is dense where it is large. */
type Orbital = { wave: (p: Point) => number; middle: number; spread: number; lobes: (Point & { plus: boolean; size: number })[] };

const lobe = (x: number, y: number, z: number, plus: boolean, size: number) => ({ x, y, z, plus, size });
const D = 0.4;
/** The real shapes: s, p, and two of d. */
const ORBITALS: Orbital[] = [
  { wave: (p) => p.z, middle: 0.5, spread: 0.28, lobes: [lobe(0, 0, 0.5, true, 0.62), lobe(0, 0, -0.5, false, 0.62)] },
  { wave: (p) => 2 * p.x * p.y, middle: 0.62, spread: 0.17, lobes: [lobe(D, D, 0, true, 0.5), lobe(-D, -D, 0, true, 0.5), lobe(D, -D, 0, false, 0.5), lobe(-D, D, 0, false, 0.5)] },
  { wave: () => 1, middle: 0.5, spread: 0.26, lobes: [lobe(0, 0, 0, true, 1)] },
  { wave: (p) => (3 * p.z * p.z - 1) / 2, middle: 0.62, spread: 0.17, lobes: [lobe(0, 0, 0.6, true, 0.55), lobe(0, 0, -0.6, true, 0.55), lobe(0, 0, 0, false, 0.62)] },
];
/** The two halves of a wave, plus and minus, in the colours of the logos. */
const PAIRS = [['#ffd43b', '#ff5a8a'], ['#6fe3ff', '#b48bff'], ['#ff9f4a', '#ff4f9a'], ['#8fd0ff', '#ffd98a'], ['#d9a8ff', '#5cc8ff']];

type Atom = {
  x: number; y: number; vx: number; vy: number;
  /** How far its cloud reaches. */
  r: number;
  orbital: Orbital;
  colours: string[];
  cloud: { plus: Point[]; minus: Point[] };
  turn: number; lean: number; spin: number;
  /** 1 just after a tap close to it, then back to 0. */
  excited: number;
};
type Spark = { x: number; y: number; vx: number; vy: number; colour: string; life: number };

/** Places in the cloud where the electron could be found, more of them where that is more likely. */
function makeCloud({ wave, middle, spread }: Orbital, count: number): Atom['cloud'] {
  const cloud: Atom['cloud'] = { plus: [], minus: [] };
  for (let made = 0, tries = 0; made < count && tries < count * 30; tries++) {
    const z = Math.random() * 2 - 1, angle = Math.random() * 6.283, flat = Math.sqrt(1 - z * z);
    const p = { x: flat * Math.cos(angle), y: flat * Math.sin(angle), z };
    const size = wave(p);
    if (Math.random() > size ** 4) continue;
    const far = Math.min(1.1, Math.abs(middle + spread * (Math.random() + Math.random() + Math.random() - 1.5) * 1.35));
    (size > 0 ? cloud.plus : cloud.minus).push({ x: p.x * far, y: p.y * far, z: p.z * far });
    made += 1;
  }
  return cloud;
}

/** A soft light. Copying a picture is much less work than drawing it each time. */
function makeGlow(colour: string, stops: [number, string][]): HTMLCanvasElement {
  const picture = document.createElement('canvas');
  picture.width = picture.height = 128;
  const pen = picture.getContext('2d')!;
  const fill = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, strength] of stops) fill.addColorStop(at, colour + strength);
  pen.fillStyle = fill;
  pen.fillRect(0, 0, 128, 128);
  return picture;
}

/**
 * Atoms as they are: a tiny bright nucleus in a cloud of electrons, in the shapes that the orbitals really have. They
 * drift and turn, and two that meet share electrons. They keep away from the pointer and from the words (elements with
 * data-clear). A tap throws out electrons and excites the atoms around it.
 */
export default function Atoms({ count }: { count: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const area = canvas?.parentElement;
    const pen = canvas?.getContext('2d');
    if (!canvas || !area || !pen) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mist = new Map(PAIRS.flat().map((colour) => [colour, makeGlow(colour, [[0, 'c0'], [0.3, '8c'], [0.6, '38'], [0.82, '0c'], [1, '00']])]));
    const shade = makeGlow('#0b0524', [[0, 'b0'], [0.55, '78'], [1, '00']]);
    const nucleus = makeGlow('#ffffff', [[0, 'ff'], [0.13, 'ff'], [0.2, 'a0'], [0.45, '30'], [1, '00']]);
    let clock = 0;
    /** A slow device draws only every second or third grain. */
    let every = 1, slow = 0;
    let width = 0, height = 0, raf = 0, last = 0, visible = true;
    let words: { left: number; right: number; top: number; bottom: number }[] = [];
    let pointer = { x: -999, y: -999 };
    let atoms: Atom[] = [];
    let sparks: Spark[] = [];

    const measure = () => {
      const box = area.getBoundingClientRect();
      const scale = Math.min(2, window.devicePixelRatio || 1);
      width = box.width;
      height = box.height;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      findWords();
    };
    // The words grow and shrink, so this is done again every second.
    const findWords = () => {
      const box = area.getBoundingClientRect();
      words = Array.from(area.querySelectorAll('[data-clear]')).map((item) => {
        const r = item.getBoundingClientRect();
        return { left: r.left - box.left - 12, right: r.right - box.left + 12, top: r.top - box.top - 8, bottom: r.bottom - box.top + 8 };
      });
    };

    const start = () => {
      const small = width < 760;
      const many = small ? Math.ceil(count * 0.6) : count;
      atoms = Array.from({ length: many }, (_, i) => {
        const angle = Math.random() * 6.3;
        const orbital = ORBITALS[i % ORBITALS.length];
        const r = (i % 3 === 0 ? 104 + Math.random() * 20 : 58 + Math.random() * 22) * (height < 300 ? 0.6 : small ? 0.68 : 1);
        return {
          x: Math.random() * width, y: Math.random() * height, vx: Math.cos(angle) * 20, vy: Math.sin(angle) * 20, r, orbital,
          colours: PAIRS[i % PAIRS.length], cloud: makeCloud(orbital, Math.round(r * (small ? 8 : 9))),
          turn: Math.random() * 6.3, lean: Math.random() * 6.3, spin: (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.3), excited: 0,
        };
      });
    };

    const move = (dt: number) => {
      clock += dt;
      atoms.forEach((a, i) => {
        // Clouds may lie over each other. The part inside may not.
        const core = a.r * 0.8;
        a.excited = Math.max(0, a.excited - dt * 0.5);
        a.turn += a.spin * (1 + a.excited * 5) * dt;
        a.lean += a.spin * 0.6 * (1 + a.excited * 5) * dt;
        const push = (x: number, y: number, strength: number) => {
          a.vx += x * strength * dt;
          a.vy += y * strength * dt;
        };
        for (const w of words) {
          if (a.x + core < w.left || a.x - core > w.right || a.y + core < w.top || a.y - core > w.bottom) continue;
          // Out through the nearest side that is not the edge of the area.
          const ways = [
            [w.right - a.x, 1, 0, width - w.right], [a.x - w.left, -1, 0, w.left], [a.y - w.top, 0, -1, w.top], [w.bottom - a.y, 0, 1, height - w.bottom],
          ].filter(([, , , room]) => room > core * 2).sort((p, q) => p[0] - q[0]);
          if (ways[0]) push(ways[0][1], ways[0][2], 700);
        }
        const px = a.x - pointer.x, py = a.y - pointer.y, p = Math.hypot(px, py) || 1;
        if (p < 150) push(px / p, py / p, (150 - p) * 9);
        for (let j = i + 1; j < atoms.length; j++) {
          const b = atoms[j];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = core + b.r * 0.8 - d;
          if (over <= 0) continue;
          const x = dx / d, y = dy / d;
          const speed = (b.vx - a.vx) * x + (b.vy - a.vy) * y;
          a.x -= x * over / 2; a.y -= y * over / 2; b.x += x * over / 2; b.y += y * over / 2;
          if (speed < 0) { a.vx += x * speed; a.vy += y * speed; b.vx -= x * speed; b.vy -= y * speed; }
        }
        const speed = Math.hypot(a.vx, a.vy) || 1;
        // Slows down after a push, and never stops.
        const want = speed + ((speed > 26 ? 26 : 18) - speed) * dt * 1.6;
        a.vx *= want / speed; a.vy *= want / speed;
        a.x += a.vx * dt; a.y += a.vy * dt;
        if (a.x < core) { a.x = core; a.vx = Math.abs(a.vx); }
        if (a.x > width - core) { a.x = width - core; a.vx = -Math.abs(a.vx); }
        if (a.y < core) { a.y = core; a.vy = Math.abs(a.vy); }
        if (a.y > height - core) { a.y = height - core; a.vy = -Math.abs(a.vy); }
      });
      sparks.forEach((s) => { s.vx *= 1 - 1.3 * dt; s.vy *= 1 - 1.3 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 0.8; });
      sparks = sparks.filter((s) => s.life > 0);
    };

    const glow = (picture: HTMLCanvasElement, x: number, y: number, r: number, alpha: number) => {
      pen.globalAlpha = Math.min(1, alpha);
      pen.drawImage(picture, x - r, y - r, r * 2, r * 2);
    };

    const drawAtom = (a: Atom) => {
      const r = a.r * (1 + a.excited * 0.35);
      const light = 1 + a.excited;
      const ct = Math.cos(a.turn), st = Math.sin(a.turn), cl = Math.cos(a.lean), sl = Math.sin(a.lean);
      // Turned round two axes, and seen from the front.
      const across = (p: Point) => p.x * ct + p.z * st;
      const deep = (p: Point) => p.z * ct - p.x * st;
      for (const one of a.orbital.lobes) {
        const z = deep(one), x = across(one), y = one.y * cl - z * sl;
        // Two halves behind each other would add up to white.
        const apart = a.orbital.lobes.length < 2 ? 1 : 0.4 + 0.6 * Math.min(1, Math.hypot(x, y) * 2.2);
        glow(mist.get(a.colours[one.plus ? 0 : 1])!, a.x + x * r, a.y + y * r, one.size * r * 1.1, apart * (0.72 + (one.y * sl + z * cl) * 0.35) * light);
      }
      [a.cloud.plus, a.cloud.minus].forEach((points, half) => {
        pen.fillStyle = a.colours[half];
        // The near side is brighter, with larger grains. Each side is drawn in one go.
        for (const near of [false, true]) {
          pen.globalAlpha = Math.min(1, (near ? 0.7 : 0.32) * light);
          const size = near ? 1.15 : 0.9;
          for (let n = 0; n < points.length; n += every) {
            const p = points[n];
            const z = deep(p);
            if (p.y * sl + z * cl > 0 !== near) continue;
            pen.fillRect(a.x + across(p) * r, a.y + (p.y * cl - z * sl) * r, size, size);
          }
        }
      });
      glow(nucleus, a.x, a.y, 6 + r * 0.13, 1);
    };

    /** The electrons that two atoms share gather between them. */
    const drawBond = (a: Atom, b: Atom, strength: number) => {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const wide = Math.min(a.r, b.r) * 0.32;
      glow(mist.get(a.colours[0])!, a.x + dx / 2, a.y + dy / 2, d * 0.42, strength * 0.7);
      pen.fillStyle = '#fff';
      for (let n = 0; n < 46; n++) {
        const along = (n * 0.618 + Math.sin(n * 91.7) + clock * (n % 2 ? 0.16 : -0.16)) % 1;
        const t = along < 0 ? along + 1 : along;
        const side = Math.sin(n * n * 1.7 + clock * 0.9) * wide * Math.sin(t * 3.1416);
        pen.globalAlpha = strength * (0.35 + 0.55 * Math.sin(t * 3.1416));
        pen.fillRect(a.x + dx * t - (dy / d) * side, a.y + dy * t + (dx / d) * side, 1.3, 1.3);
      }
    };

    const draw = () => {
      pen.globalCompositeOperation = 'source-over';
      pen.clearRect(0, 0, width, height);
      // Light shows only on something dark.
      for (const a of atoms) glow(shade, a.x, a.y, a.r * 1.35, 0.85);
      pen.globalCompositeOperation = 'lighter';
      atoms.forEach((a, i) => {
        for (let j = i + 1; j < atoms.length; j++) {
          const b = atoms[j];
          const gap = Math.hypot(b.x - a.x, b.y - a.y) - (a.r + b.r) * 0.8;
          if (gap < 50) drawBond(a, b, Math.min(1, (50 - gap) / 40));
        }
      });
      atoms.forEach(drawAtom);
      pen.lineCap = 'round';
      pen.lineWidth = 2;
      for (const s of sparks) {
        pen.globalAlpha = Math.min(1, s.life * 1.6);
        pen.strokeStyle = s.colour;
        pen.beginPath(); pen.moveTo(s.x, s.y); pen.lineTo(s.x - s.vx * 0.05, s.y - s.vy * 0.05); pen.stroke();
        glow(nucleus, s.x, s.y, 7, s.life * 1.6);
      }
      pen.globalAlpha = 1;
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      slow = slow * 0.96 + (now - last) * 0.04;
      if (slow > 30 && every < 3) { every += 1; slow = 16; }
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
      for (let i = 0; i < 30 && sparks.length < 120; i++) {
        const angle = Math.random() * 6.3, speed = 120 + Math.random() * 420;
        sparks.push({ x: pointer.x, y: pointer.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, colour: PAIRS[i % PAIRS.length][i % 2], life: 0.6 + Math.random() * 0.6 });
      }
      for (const a of atoms) if (Math.hypot(a.x - pointer.x, a.y - pointer.y) < 320) a.excited = 1;
      if (e.pointerType === 'touch') onLeave();
    };

    measure();
    start();
    for (let i = 0; i < 240; i++) move(1 / 30);
    draw();
    const sizes = new ResizeObserver(() => { measure(); draw(); });
    sizes.observe(area);
    const again = window.setInterval(() => { if (visible) findWords(); }, 1000);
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
      window.clearInterval(again);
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
