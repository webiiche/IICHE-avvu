import { describe, expect, it } from 'vitest';
import { hasSnow, hasSnowPile } from '@/lib/new-year-theme';
import { createPile, landFlake, pileHeightAt, pileLimit, resizePile, settlePile, sweepPile } from '@/lib/snow-pile';

const total = (pile: Float32Array) => pile.reduce((sum, h) => sum + h, 0);

describe('snow pile', () => {
  it('grows where flakes land and never passes its limit', () => {
    const pile = createPile(400);
    landFlake(pile, 200, 3, 50);
    expect(pileHeightAt(pile, 200)).toBeCloseTo(3);
    expect(pileHeightAt(pile, 40)).toBe(0);
    for (let i = 0; i < 500; i++) landFlake(pile, 200, 3, 50);
    expect(pileHeightAt(pile, 200)).toBeCloseTo(pileLimit(50, 50), 3);
  });

  it('settles steep snow without losing any', () => {
    const pile = createPile(400);
    pile[50] = 40;
    for (let i = 0; i < 300; i++) settlePile(pile);
    expect(pile[50]).toBeLessThan(20);
    expect(total(pile)).toBeCloseTo(40, 2);
  });

  it('is wiped only where the finger passes', () => {
    const pile = createPile(400).fill(30);
    expect(sweepPile(pile, { x: 100, y: 780 }, { x: 200, y: 780 }, 800, 30)).toBeGreaterThan(0);
    expect(pileHeightAt(pile, 152)).toBe(0);
    expect(pileHeightAt(pile, 300)).toBe(30);
    expect(sweepPile(pile, { x: 0, y: 300 }, { x: 400, y: 300 }, 800, 30)).toBe(0);
  });

  it('keeps its shape when the window changes width', () => {
    const pile = createPile(400).fill(12);
    expect(Array.from(resizePile(pile, 900)).every((h) => h === 12)).toBe(true);
  });

  it('stays away from meetings, chat and games', () => {
    expect(hasSnow('/meet/abc')).toBe(false);
    for (const path of ['/play', '/gate', '/meet/abc', '/chat', '/dashboard/chat/group', '/dashboard/ai']) expect(hasSnowPile(path)).toBe(false);
    for (const path of ['/', '/dashboard', '/dashboard/meetings', '/events']) expect(hasSnowPile(path)).toBe(true);
  });
});
