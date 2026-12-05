import { describe, expect, it } from 'vitest';
import { bundledRawContent, loadContent, validateContent, type RawContent } from '../src/data';
import { pauseGlamour } from '../src/data/features';
import {
  claimableQuests,
  claimDaily,
  createInitialState,
  Decimal,
  payFloorFirstWin,
} from '../src/game';

/** The raw bundled content with the glamour switch set as asked. */
const rawWith = (glamour: boolean, rate?: number): RawContent => {
  const raw = bundledRawContent();
  return {
    ...raw,
    features: { glamour },
    ...(rate === undefined
      ? {}
      : { scrolls: { ...(raw.scrolls as object), glamourAsSummon: rate } }),
  } as RawContent;
};
/** Summon Scrolls a Glamour Scroll pays while paused, as shipped (`scrolls.json`). */
const RATE = loadContent().scrolls.glamourAsSummon;

/** Every `resource` named anywhere in a JSON value, as the list of ids. */
function resourcesIn(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => resourcesIn(v, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === 'resource' && typeof v === 'string') out.push(v);
      else resourcesIn(v, out);
    }
  }
  return out;
}

describe('Glamour paused: the switch', () => {
  it('ships off, and the content says so', () => {
    expect(loadContent().features.glamour).toBe(false);
  });

  it('can be flipped back on: the content then keeps every Glamour reward', () => {
    const on = validateContent(rawWith(true));
    expect(on.features.glamour).toBe(true);
    expect(on.quests.some((q) => q.id === 'cosmetics_1')).toBe(true);
    expect(on.portals.some((p) => p.kind === 'cosmetics')).toBe(true);
  });

  it('keeps the Glamour Scroll and both gates in the data (hidden, not deleted)', () => {
    const off = loadContent();
    expect(off.resourceById.get('glamour_scroll')?.feature).toBe('glamour');
    expect(off.portals.some((p) => p.id === 'wardrobe_gate')).toBe(true);
    expect(off.portals.some((p) => p.id === 'legacy_gate')).toBe(true);
  });
});

describe('Glamour paused: rewards pay Summon Scrolls instead', () => {
  it('no reward in the content names a Glamour Scroll while paused (gates keep their price)', () => {
    const raw = pauseGlamour(rawWith(false));
    const rest = Object.fromEntries(
      Object.entries(raw).filter(([k]) => !['portals', 'resources', 'scrolls'].includes(k)),
    );
    expect(resourcesIn(rest)).not.toContain('glamour_scroll');
  });

  it('a quest that gave Glamour Scrolls gives Summon Scrolls at the data rate', () => {
    const on = validateContent(rawWith(true));
    const off = validateContent(rawWith(false));
    const before = on.questById.get('trial_clear')!;
    const after = off.questById.get('trial_clear')!;
    const sum = (rs: typeof before.reward, ids: string[]): number =>
      rs
        .filter((r) => ids.includes(r.resource))
        .reduce((a, r) => a + new Decimal(r.amount).toNumber(), 0);
    expect(sum(before.reward, ['glamour_scroll'])).toBeGreaterThan(0);
    expect(RATE).toBeGreaterThan(0);
    expect(RATE).toBeLessThanOrEqual(1);
    // a whole reward stays whole, and at least one scroll
    expect(sum(after.reward, ['summon_scroll'])).toBe(
      sum(before.reward, ['summon_scroll']) +
        Math.max(1, Math.round(RATE * sum(before.reward, ['glamour_scroll']))),
    );
    expect(sum(after.reward, ['glamour_scroll'])).toBe(0);
  });

  it('merges into the Summon line when a reward paid both', () => {
    const raw = pauseGlamour({
      ...rawWith(false, 1),
      dummy: [
        { resource: 'summon_scroll', amount: '15' },
        { resource: 'glamour_scroll', amount: '5' },
        { resource: 'x', amounts: ['1'] },
      ],
    } as unknown as RawContent) as unknown as { dummy: { resource: string; amount?: string }[] };
    expect(raw.dummy).toEqual([
      { resource: 'summon_scroll', amount: '20' },
      { resource: 'x', amounts: ['1'] },
    ]);
  });

  it('renames the line when only Glamour was paid, and sums per-level amounts', () => {
    const raw = pauseGlamour({
      ...rawWith(false, 1),
      dummy: [
        { resource: 'summon_scroll', amounts: ['0.1', '0.2'] },
        { resource: 'glamour_scroll', amounts: ['0.05', '0.1'] },
        [{ resource: 'glamour_scroll', amount: '3' }],
      ],
    } as unknown as RawContent) as unknown as { dummy: unknown[] };
    expect(raw.dummy).toEqual([
      { resource: 'summon_scroll', amounts: ['0.15', '0.3'] },
      [{ resource: 'summon_scroll', amount: '3' }],
    ]);
  });

  it('pays a Glamour Scroll as the rate of `scrolls.json` in Summon Scrolls', () => {
    const raw = pauseGlamour({
      ...rawWith(false, 0.5),
      dummy: [
        { resource: 'summon_scroll', amount: '15' },
        { resource: 'glamour_scroll', amount: '5' },
        [{ resource: 'glamour_scroll', amounts: ['3', '1', '0.5'] }],
        [{ resource: 'glamour_scroll', amount: '12' }],
      ],
    } as unknown as RawContent) as unknown as { dummy: unknown[] };
    expect(raw.dummy).toEqual([
      { resource: 'summon_scroll', amount: '18' },
      // whole amounts stay whole (rounded, at least 1); a fraction is kept exact
      [{ resource: 'summon_scroll', amounts: ['2', '1', '0.25'] }],
      [{ resource: 'summon_scroll', amount: '6' }],
    ]);
  });

  it('does nothing when the switch is on', () => {
    const raw = rawWith(true);
    expect(pauseGlamour(raw)).toBe(raw);
  });

  it('hides the quests and the shop line that point at the gates, but keeps their saved progress', () => {
    const off = loadContent();
    for (const id of ['cosmetics_1', 'cosmetics_5', 'cosmetics_10', 'full_set']) {
      expect(off.quests.some((q) => q.id === id)).toBe(false);
      expect(off.questById.has(id)).toBe(true);
    }
    expect(off.shardShop.some((i) => i.id === 'glamour_scrolls')).toBe(false);
    const on = validateContent(rawWith(true));
    expect(on.quests.some((q) => q.id === 'cosmetics_1')).toBe(true);
  });

  it('a finished hidden quest is not counted on the Goals button', () => {
    const off = loadContent();
    const state = createInitialState(off);
    state.quests['cosmetics_1'] = { doneAt: 1, claimed: false };
    expect(claimableQuests(state)).toBe(1);
    expect(claimableQuests(state, off)).toBe(0);
  });

  it('the first win of a floor pays Summon Scrolls only, the Glamour part added to them', () => {
    const on = validateContent(rawWith(true));
    const off = loadContent();
    const dungeon = off.dungeons[0]!;
    const lumpsOn = payLumps(on, dungeon.id);
    const lumpsOff = payLumps(off, dungeon.id);
    expect(lumpsOff.map((l) => l.resource)).toEqual(['summon_scroll']);
    expect(lumpsOff[0]!.amount.toNumber()).toBeCloseTo(
      lumpsOn.reduce(
        (a, l) => a + l.amount.toNumber() * (l.resource === 'glamour_scroll' ? RATE : 1),
        0,
      ),
      6,
    );
  });

  it('the daily reward pays Summon Scrolls only and leaves owned Glamour Scrolls alone', () => {
    const off = loadContent();
    const state = createInitialState(off);
    state.resources['glamour_scroll'] = new Decimal(7);
    const r = claimDaily(state, off, '2026-12-04');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lumps.map((l) => l.resource)).toEqual(['summon_scroll']);
    expect(r.lumps[0]!.amount.toNumber()).toBeCloseTo(3 + 1.5 * RATE, 6);
    expect(r.state.resources['glamour_scroll']!.toNumber()).toBe(7);
  });
});

function payLumps(content: ReturnType<typeof loadContent>, dungeonId: string) {
  const state = createInitialState(content);
  return payFloorFirstWin(state, content, dungeonId, 'normal', 1);
}
