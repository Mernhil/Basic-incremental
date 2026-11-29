import { Decimal } from '../../../game';

/** Most flying icons per reward type, per quest (the last landing adds the rest). */
export const MAX_FLIGHTS_PER_REWARD = 8;
/** Gap between one icon's take-off and the next (ms). */
export const FLIGHT_GAP_MS = 60;
/** Gap between one quest's batch and the next in Claim all (ms). */
export const BATCH_GAP_MS = 180;

export interface RewardLine {
  resource: string;
  amount: Decimal;
}

export interface PlannedFlight {
  resource: string;
  /** What the counter gains when this icon lands. */
  delta: Decimal;
  /** Which quest's batch (the index in the claim) it belongs to. */
  batch: number;
  /** Delay from the claim until take-off (ms). */
  startMs: number;
}

/**
 * The flights of a claim (DESIGN.md §11 feel, art controller brief 2026-11-28): one icon per unit
 * of each reward, up to 8 per reward, 60 ms apart, each quest's batch 180 ms after the one before.
 * The deltas of one reward always add up to its amount exactly, so a counter that gets every
 * landing ends on the true total (the last landing carries the part the cap left over).
 */
export function planClaimFlights(quests: ReadonlyArray<readonly RewardLine[]>): PlannedFlight[] {
  const out: PlannedFlight[] = [];
  quests.forEach((rewards, q) => {
    let k = 0;
    for (const r of rewards) {
      if (!r.amount.gt(0)) continue;
      const n = Math.min(MAX_FLIGHTS_PER_REWARD, Math.max(1, r.amount.ceil().toNumber()));
      const each = r.amount.div(n).floor();
      let left = r.amount;
      for (let i = 0; i < n; i++) {
        const delta = i === n - 1 ? left : each;
        left = left.sub(delta);
        out.push({
          resource: r.resource,
          delta,
          batch: q,
          startMs: q * BATCH_GAP_MS + k++ * FLIGHT_GAP_MS,
        });
      }
    }
  });
  return out;
}

/** The amount each resource is held back at claim time: the sum of its landings. */
export function heldByResource(flights: readonly PlannedFlight[]): Map<string, Decimal> {
  const held = new Map<string, Decimal>();
  for (const f of flights)
    held.set(f.resource, (held.get(f.resource) ?? new Decimal(0)).add(f.delta));
  return held;
}
