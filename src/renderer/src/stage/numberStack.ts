/**
 * Where a floating number goes when several land on the same box close together (DESIGN.md §2
 * Attack animations): each one still alive over a box lifts the next one a step higher and
 * alternates it to the side, so a run of hits reads as a stack instead of one smeared number.
 * Pure (the caller passes the clock), so it is unit tested.
 */

export interface StackStep {
  /** Added to the number's y, as a share of the host's height (negative = higher). */
  dy: number;
  /** Added to the number's x, as a share of the host's width. */
  dx: number;
}

export interface NumberStack {
  /** The offset for a number that lands on `key` at `now` ms. */
  next(key: string, now: number): StackStep;
}

/**
 * `life` ms is how long a number stays in the way; `rise` the lift per number still alive
 * (host share); `sway` the sideways step; at most `max` numbers stack before the offset repeats.
 */
export function createNumberStack(life = 700, rise = 0.08, sway = 0.03, max = 4): NumberStack {
  const open = new Map<string, number[]>();
  return {
    next(key, now) {
      const alive = (open.get(key) ?? []).filter((t) => now - t < life);
      const n = alive.length % max;
      alive.push(now);
      open.set(key, alive);
      return { dy: n === 0 ? 0 : -rise * n, dx: n === 0 ? 0 : (n % 2 === 1 ? 1 : -1) * sway };
    },
  };
}
