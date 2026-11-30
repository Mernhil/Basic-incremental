/**
 * The duel's showing rules for ultimates and the words on the enemy card. Pure, so tests reach it
 * without a screen (stage/arena.ts uses it).
 *
 * - Ultimates (a card's signature on a full gauge) each show their banner at once, in the banner
 *   lane: an invisible tab over the fight laid out like a race's timing tower. A new banner takes the
 *   top slot and pushes the ones still showing down one slot each; a row leaves on its own timer (the
 *   banner's pop-up as it always was) and the rows under it move up. Nothing waits and nothing is
 *   merged, and the fight never pauses for the showing.
 * - A card has at most one row: when it fires again while its older row still shows, the older row
 *   is replaced. A team has four cards, so the lane holds at most `LANE_MAX` rows.
 * - CRIT! and BREAK! are stamps on the enemy card, never in this lane.
 */

/** Most rows in the lane (a team has four cards). */
export const LANE_MAX = 4;

/** A banner in the lane: its own number and the card that fired it. */
export interface LaneRow {
  id: number;
  cardId: string;
}

/**
 * `row` enters on top. The same card's older row is dropped; rows beyond `max` (the lowest, the
 * oldest) are dropped too. `dropped` rows are to be ended by the caller.
 */
export function enterLane<T extends LaneRow>(
  lane: readonly T[],
  row: T,
  max: number = LANE_MAX,
): { lane: T[]; dropped: T[] } {
  const same = lane.filter((r) => r.cardId === row.cardId);
  const rest = lane.filter((r) => r.cardId !== row.cardId);
  const all = [row, ...rest];
  const keep = all.slice(0, max);
  return { lane: keep, dropped: [...same, ...all.slice(max)] };
}

/** The lane without the row numbered `id` (it faded out); the rows under it move up. */
export function leaveLane<T extends LaneRow>(lane: readonly T[], id: number): T[] {
  return lane.filter((r) => r.id !== id);
}

/** The slot of row `id`, 0 on top; -1 when it is not in the lane. */
export function laneSlot(lane: readonly LaneRow[], id: number): number {
  return lane.findIndex((r) => r.id === id);
}

/** A place on the enemy card, as fractions of its width and height. */
export interface Spot {
  x: number;
  y: number;
}

/**
 * The band each stamp lands in, around the card's middle column: BREAK! takes the upper slot, CRIT!
 * the lower, so the two words never cross.
 */
const STAMP_BAND = {
  crit: { x: [0.35, 0.65], y: [0.66, 0.76] },
  break: { x: [0.35, 0.65], y: [0.14, 0.24] },
} as const;

/** Nearest two stamps may sit to each other (fraction of the card's width, y counts half). */
export const STAMP_GAP = 0.16;

const gap = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, (a.y - b.y) * 2);

/**
 * Where a stamp lands: a random place in its band that keeps `STAMP_GAP` from the stamps still
 * showing; when none fits, the farthest tried. `rnd` is Math.random in the game.
 */
export function stampSpot(
  kind: 'crit' | 'break',
  showing: readonly Spot[],
  rnd: () => number = Math.random,
): Spot {
  const band = STAMP_BAND[kind];
  // eight random tries, then the four corners of the band: a corner is always far from one stamp
  const tries: Spot[] = [];
  for (let i = 0; i < 8; i += 1)
    tries.push({
      x: band.x[0] + rnd() * (band.x[1] - band.x[0]),
      y: band.y[0] + rnd() * (band.y[1] - band.y[0]),
    });
  for (const x of band.x) for (const y of band.y) tries.push({ x, y });
  let best = tries[0]!;
  let bestGap = -1;
  for (const spot of tries) {
    const near = showing.reduce((m, s) => Math.min(m, gap(spot, s)), Infinity);
    if (near >= STAMP_GAP) return spot;
    if (near > bestGap) {
      best = spot;
      bestGap = near;
    }
  }
  return best;
}
