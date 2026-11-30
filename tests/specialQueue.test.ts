import { describe, expect, it } from 'vitest';
import {
  LANE_MAX,
  STAMP_GAP,
  enterLane,
  laneSlot,
  leaveLane,
  stampSpot,
} from '../src/renderer/src/stage/specialQueue';

const row = (id: number, cardId: string) => ({ id, cardId });
const ids = (lane: readonly { id: number }[]): number[] => lane.map((r) => r.id);

describe('the banner lane (a timing tower of ultimate banners)', () => {
  it('a new banner enters on top and pushes the earlier ones down one slot each', () => {
    let lane = enterLane([], row(1, 'a')).lane;
    expect(ids(lane)).toEqual([1]);
    lane = enterLane(lane, row(2, 'b')).lane;
    lane = enterLane(lane, row(3, 'c')).lane;
    expect(ids(lane)).toEqual([3, 2, 1]);
    expect(laneSlot(lane, 3)).toBe(0);
    expect(laneSlot(lane, 1)).toBe(2);
  });

  it('four ultimates landing together make four rows: none is merged or waits', () => {
    let lane: ReturnType<typeof row>[] = [];
    for (const [i, c] of ['a', 'b', 'c', 'd'].entries()) {
      const q = enterLane(lane, row(i + 1, c));
      expect(q.dropped).toEqual([]);
      lane = q.lane;
    }
    expect(ids(lane)).toEqual([4, 3, 2, 1]);
    expect(lane).toHaveLength(LANE_MAX);
  });

  it('a row that leaves lets the rows under it move up', () => {
    const lane = ['a', 'b', 'c'].reduce(
      (l, c, i) => enterLane(l, row(i + 1, c)).lane,
      [] as ReturnType<typeof row>[],
    );
    const after = leaveLane(lane, 2);
    expect(ids(after)).toEqual([3, 1]);
    expect(laneSlot(after, 1)).toBe(1);
  });

  it('leaving a row that is not there changes nothing', () => {
    const lane = enterLane([], row(1, 'a')).lane;
    expect(leaveLane(lane, 9)).toEqual(lane);
  });

  it('a card fires again while its row still shows: the older row is replaced', () => {
    let lane = enterLane([], row(1, 'a')).lane;
    lane = enterLane(lane, row(2, 'b')).lane;
    const q = enterLane(lane, row(3, 'a'));
    expect(ids(q.lane)).toEqual([3, 2]);
    expect(ids(q.dropped)).toEqual([1]);
  });

  it('never holds more than the cap: the oldest, lowest row goes', () => {
    const lane = [4, 3, 2, 1].map((i) => row(i, `c${i}`));
    const q = enterLane(lane, row(5, 'z'));
    expect(ids(q.lane)).toEqual([5, 4, 3, 2]);
    expect(ids(q.dropped)).toEqual([1]);
  });
});

describe('stamps on the enemy card', () => {
  it('BREAK! takes the upper slot and CRIT! the lower, never crossing', () => {
    for (const r of [0, 0.5, 0.99]) {
      const crit = stampSpot('crit', [], () => r);
      const brk = stampSpot('break', [], () => r);
      expect(brk.y).toBeLessThan(0.3);
      expect(crit.y).toBeGreaterThan(0.6);
      expect(crit.y - brk.y).toBeGreaterThan(0.4);
    }
  });

  it('never sits on a stamp that is still showing (two at a time, 200 seeded tries)', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    for (let n = 0; n < 200; n += 1) {
      const first = stampSpot('crit', [], rnd);
      const second = stampSpot('crit', [first], rnd);
      expect(Math.hypot(second.x - first.x, (second.y - first.y) * 2)).toBeGreaterThanOrEqual(
        STAMP_GAP,
      );
    }
  });

  it('falls back to the farthest try when the band is full', () => {
    const spot = stampSpot('break', [{ x: 0.17, y: 0.17 }], () => 0.5);
    expect(spot.x).toBeGreaterThan(0);
  });
});

describe('every fighting card has a cut-in, so no ultimate needs another style', () => {
  it('covers each fighting weapon type with each element', async () => {
    const { loadContent } = await import('../src/data');
    const { hasSpecial } = await import('../src/renderer/src/stage/specialData');
    const missing = loadContent()
      .cards.filter((c) => c.job === 'fighting')
      .filter((c) => !hasSpecial(c.item?.kind, c.element, c.tier))
      .map((c) => `${c.id} (${c.item?.kind}, ${c.element})`);
    expect(missing).toEqual([]);
  });
});
