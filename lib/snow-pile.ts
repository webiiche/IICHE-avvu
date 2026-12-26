/**
 * The snow lying along the bottom of the screen (components/NewYearTheme.tsx): one height, in
 * pixels, for every SNOW_COLUMN pixels of screen width. No drawing here, so it can be tested.
 */
export const SNOW_COLUMN = 4;

/** Steepest step between two neighbouring columns before the snow slides down. */
const MAX_STEP = 3;

export function createPile(width: number): Float32Array {
  return new Float32Array(Math.ceil(width / SNOW_COLUMN) + 1);
}

/** Keeps the snow when the window changes width. */
export function resizePile(pile: Float32Array, width: number): Float32Array {
  const next = createPile(width);
  for (let i = 0; i < next.length; i++) {
    next[i] = pile[Math.round((i / (next.length - 1)) * (pile.length - 1))] || 0;
  }
  return next;
}

/** The deepest the snow gets at a column: a gentle wave, so a full pile looks like drifts. */
export function pileLimit(column: number, depth: number): number {
  return depth * (0.78 + 0.14 * Math.sin(column / 17) + 0.08 * Math.sin(column / 7 + 2));
}

export function pileHeightAt(pile: Float32Array, x: number): number {
  return pile[Math.round(x / SNOW_COLUMN)] || 0;
}

/** One flake lands at x as a small soft mound. */
export function landFlake(pile: Float32Array, x: number, size: number, depth: number): void {
  const centre = Math.round(x / SNOW_COLUMN);
  const reach = 5;
  for (let d = -reach; d <= reach; d++) {
    const i = centre + d;
    if (i < 0 || i >= pile.length) continue;
    const added = size * (0.5 + 0.5 * Math.cos((d / (reach + 1)) * Math.PI));
    // Snow that is already deeper (after a resize) stays; new snow never goes over the limit.
    pile[i] = Math.max(pile[i], Math.min(pileLimit(i, depth), pile[i] + added));
  }
}

/** Lets steep edges slide, without losing or adding snow. */
export function settlePile(pile: Float32Array): void {
  for (let i = 1; i < pile.length; i++) {
    const step = pile[i] - pile[i - 1];
    const over = Math.abs(step) - MAX_STEP;
    if (over <= 0) continue;
    const moved = (over / 4) * Math.sign(step);
    pile[i] -= moved;
    pile[i - 1] += moved;
  }
}

/**
 * Wipes away the snow touched by a finger or mouse moving from one point to another.
 * floor is the y of the bottom of the screen. Returns how much was removed.
 */
export function sweepPile(
  pile: Float32Array,
  from: { x: number; y: number },
  to: { x: number; y: number },
  floor: number,
  brush: number
): number {
  let removed = 0;
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (brush / 2)));
  for (let s = 0; s <= steps; s++) {
    const x = from.x + ((to.x - from.x) * s) / steps;
    const y = from.y + ((to.y - from.y) * s) / steps;
    const first = Math.max(0, Math.ceil((x - brush) / SNOW_COLUMN));
    const last = Math.min(pile.length - 1, Math.floor((x + brush) / SNOW_COLUMN));
    for (let i = first; i <= last; i++) {
      const dx = i * SNOW_COLUMN - x;
      const left = Math.max(0, floor - (y + Math.sqrt(brush * brush - dx * dx)));
      if (left < pile[i]) {
        removed += pile[i] - left;
        pile[i] = left;
      }
    }
  }
  return removed;
}
