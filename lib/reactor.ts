/** Runaway: a reactor that heats itself, faster the hotter it gets. The player opens the cooling water. */
export const SAFE = { low: 60, high: 110 } as const;
export const LIMIT = { cold: 30, hot: 150 } as const;

export type Reactor = { temperature: number; cooling: number; time: number; points: number; ended: null | 'hot' | 'cold' };

export const START: Reactor = { temperature: 80, cooling: 0, time: 0, points: 0, ended: null };

export function step(now: Reactor, open: boolean, dt: number): Reactor {
  if (now.ended) return now;
  const time = now.time + dt;
  // The valve takes a moment to act, as in a real jacket.
  const cooling = now.cooling + ((open ? 1 : 0) - now.cooling) * Math.min(1, dt * 3.5);
  const feed = 1 + time / 45;
  const heat = 7 * feed * Math.exp((now.temperature - 80) / 42);
  const temperature = now.temperature + (heat - cooling * (17 + time * 0.08) * ((now.temperature + 20) / 100)) * dt;
  const inside = temperature >= SAFE.low && temperature <= SAFE.high;
  return {
    temperature,
    cooling,
    time,
    points: now.points + (inside ? dt * 10 : 0),
    ended: temperature >= LIMIT.hot ? 'hot' : temperature <= LIMIT.cold ? 'cold' : null,
  };
}
