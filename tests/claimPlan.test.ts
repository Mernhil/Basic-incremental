import { describe, expect, it } from 'vitest';
import { Decimal } from '../src/game';
import {
  BATCH_GAP_MS,
  FLIGHT_GAP_MS,
  heldByResource,
  planClaimFlights,
} from '../src/renderer/src/shell/claimPlan';

const D = (n: number | string): Decimal => new Decimal(n);

describe('planClaimFlights', () => {
  it('sends one icon per unit, 60 ms apart, each landing adding 1', () => {
    const f = planClaimFlights([
      [
        { resource: 'heirloom_scroll', amount: D(1) },
        { resource: 'summon_scroll', amount: D(2) },
      ],
    ]);
    expect(f.map((x) => x.resource)).toEqual(['heirloom_scroll', 'summon_scroll', 'summon_scroll']);
    expect(f.map((x) => x.startMs)).toEqual([0, FLIGHT_GAP_MS, 2 * FLIGHT_GAP_MS]);
    expect(f.every((x) => x.delta.eq(1))).toBe(true);
  });

  it('starts each quest of Claim all 180 ms after the one before', () => {
    const f = planClaimFlights([
      [{ resource: 'a', amount: D(1) }],
      [{ resource: 'a', amount: D(1) }],
    ]);
    expect(f.map((x) => x.startMs)).toEqual([0, BATCH_GAP_MS]);
    expect(f.map((x) => x.batch)).toEqual([0, 1]);
  });

  it('caps at 8 icons per reward and the last landing adds the rest', () => {
    const f = planClaimFlights([[{ resource: 'a', amount: D(100) }]]);
    expect(f).toHaveLength(8);
    expect(f[7]!.delta.gt(f[0]!.delta)).toBe(true);
    expect(f.reduce((s, x) => s.add(x.delta), D(0)).eq(100)).toBe(true);
  });

  it('always lands exactly the paid total, whole or not', () => {
    for (const n of ['1', '3', '8', '9', '37', '1000001', '2.5', '0.4', '1e20']) {
      const f = planClaimFlights([[{ resource: 'a', amount: D(n) }]]);
      expect(f.reduce((s, x) => s.add(x.delta), D(0)).eq(D(n))).toBe(true);
      expect(heldByResource(f).get('a')!.eq(D(n))).toBe(true);
    }
  });

  it('ignores zero rewards', () => {
    expect(planClaimFlights([[{ resource: 'a', amount: D(0) }]])).toEqual([]);
  });
});
