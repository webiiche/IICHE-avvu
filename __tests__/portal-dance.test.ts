import { describe, expect, it } from 'vitest';
import { danceAngle, danceAngles } from '@/lib/portal-dance';

describe('the dance when the portal opens', () => {
  it('starts and ends level and sways to each side in turn', () => {
    const angles = danceAngles(1344);
    expect([angles[0], angles.at(-1)]).toEqual([0, 0]);
    const swings = angles.slice(1, -1);
    expect(swings.every((a, i) => i === 0 || a === -swings[i - 1])).toBe(true);
  });
  it('turns more on a phone, but never too far', () => {
    expect(danceAngle(1344)).toBeCloseTo(3.83, 1);
    expect(danceAngle(360)).toBe(7);
  });
});
