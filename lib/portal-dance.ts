/** The page sways like the "6 7" hands: one side up, the other side down. Shown when the doors of the portal have opened. */

/** The joke ends with 2 January 2027 (IST). */
const LAST_MOMENT = Date.parse('2027-01-03T00:00:00+05:30');

export const isDanceTime = (now: number = Date.now()) => now < LAST_MOMENT;

const SWINGS = 8;
const SWING_MS = 400;

/** Degrees. The sides of the screen move about 45px, also on a phone, where the same angle would hardly show. */
export function danceAngle(width: number): number {
  return Math.min(7, (Math.atan(45 / (width / 2)) * 180) / Math.PI);
}

/** Level at the start and at the end, with the left and the right side up in turn. */
export function danceAngles(width: number): number[] {
  const angle = danceAngle(width);
  return [0, ...Array.from({ length: SWINGS }, (_, i) => (i % 2 ? -angle : angle)), 0];
}

/**
 * Sways everything marked with data-dances around the middle of the screen. A tap, a key or a scroll stops it, so
 * nobody has to wait for it. Gives null when there is no dance, or else, at the end, whether it was stopped. Each part turns by itself: turning the whole page would move what is fixed to the screen.
 */
export function danceNow(): Promise<boolean> | null {
  const root = document.documentElement;
  if (!isDanceTime() || document.hidden || root.hasAttribute('data-dancing') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const angles = danceAngles(window.innerWidth);
  const moves = [...document.querySelectorAll<HTMLElement>('[data-dances]')].map((part) => {
    const box = part.getBoundingClientRect();
    const transformOrigin = `${window.innerWidth / 2 - box.left}px ${window.innerHeight / 2 - box.top}px`;
    return part.animate(angles.map((a) => ({ transform: `rotate(${a}deg)`, transformOrigin, easing: 'ease-in-out' })), (angles.length - 1) * SWING_MS);
  });
  if (!moves.length) return null;
  root.setAttribute('data-dancing', '');
  const events = ['pointerdown', 'keydown', 'wheel'] as const;
  const stop = () => moves.forEach((move) => move.cancel());
  events.forEach((name) => window.addEventListener(name, stop, { passive: true }));
  return Promise.allSettled(moves.map((move) => move.finished)).then((ends) => {
    root.removeAttribute('data-dancing');
    events.forEach((name) => window.removeEventListener(name, stop));
    return ends.some((end) => end.status === 'rejected');
  });
}
