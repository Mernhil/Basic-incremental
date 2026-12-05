import { describe, expect, it } from 'vitest';
import { loadContent } from '../src/data';
import { MAX_STARS } from '../src/data/schemas';
import {
  createInitialState,
  createSaveText,
  CURRENT_SAVE_VERSION,
  Decimal,
  gateHeirlooms,
  gemHeirloom,
  gemMastery,
  gemThresholds,
  heirloomCards,
  newOwnedCard,
  openHeirloomGate,
  readSave,
  settleMastery,
  type TickReport,
} from '../src/game';
import { detailsView } from '../src/renderer/src/pages/detailsModel';

const content = loadContent();
const GEMS = content.resources.filter((r) => r.gem).map((r) => r.id);
const WORKER_HEIRLOOMS = content.cards.filter((c) => c.heirloom && !c.shop && c.job !== 'fighting');

const report = (): TickReport => ({ tierUps: [] }) as unknown as TickReport;

/** A state whose gem total sits at `total` (not settled yet). */
function withTotal(gem: string, total: Decimal) {
  const state = createInitialState(content);
  state.mastery.harvested[gem] = total;
  return state;
}

describe('worker Heirlooms by mastery: data (DESIGN.md Base camp)', () => {
  it('links every gem to one of the six worker Heirlooms, each used once', () => {
    expect(WORKER_HEIRLOOMS).toHaveLength(6);
    const linked = GEMS.map((g) => gemHeirloom(content, g));
    expect(linked.every((id) => id !== null)).toBe(true);
    expect(new Set(linked).size).toBe(6);
    expect([...linked].sort()).toEqual(WORKER_HEIRLOOMS.map((c) => c.id).sort());
  });

  it('pairs a wood with a logging Heirloom and an ore with a mining one', () => {
    for (const g of GEMS) {
      const card = content.cardById.get(gemHeirloom(content, g)!)!;
      const kind = content.resourceById.get(g)!.kind;
      expect(card.job, g).toBe(kind === 'tree_gem' ? 'logging' : 'mining');
    }
  });

  it('pairs the batches in order: Dragon with the tier 1 node, Leviathan with tier 2, Wildwood with tier 3', () => {
    const batchOf = (cardId: string) => content.cardById.get(cardId)!.batch ?? 'dragon';
    for (const g of GEMS) {
      const tier = content.resourceById.get(g)!.tier;
      expect(batchOf(gemHeirloom(content, g)!), g).toBe(
        ['dragon', 'leviathan', 'wildwood'][tier - 1],
      );
    }
  });

  it('has a ladder of the same length for every gem, rising, with the top tier last', () => {
    const base = content.progression.gemMastery.thresholds.length;
    for (const g of GEMS) {
      const t = gemThresholds(content, g);
      expect(t, g).toHaveLength(base);
      for (let i = 1; i < t.length; i++) expect(t[i]!.gt(t[i - 1]!), g).toBe(true);
    }
  });

  it('keeps the six out of the Gate and the three shop ones where they are', () => {
    const gate = gateHeirlooms(content);
    expect(gate).toHaveLength(28);
    expect(gate.every((c) => c.job === 'fighting')).toBe(true);
    for (const c of WORKER_HEIRLOOMS) expect(gate.includes(c)).toBe(false);
    expect(heirloomCards(content)).toHaveLength(34);
    expect(content.cards.filter((c) => c.heirloom && c.shop && c.job !== 'fighting')).toHaveLength(
      3,
    );
  });

  it('never shows a worker Heirloom behind a Gate door', () => {
    const state = createInitialState(content);
    state.resources['heirloom_scroll'] = new Decimal(1000);
    const workers = new Set(WORKER_HEIRLOOMS.map((c) => c.id));
    for (let i = 0; i < 20; i++) {
      const r = openHeirloomGate(state, content, () => (i * 0.137) % 1);
      expect(r.ok).toBe(true);
      if (r.ok) for (const d of r.doors) expect(workers.has(d)).toBe(false);
    }
  });
});

describe('worker Heirlooms by mastery: the reward', () => {
  const gem = GEMS[0]!;
  const card = (g: string) => gemHeirloom(content, g)!;
  const top = (g: string) => gemThresholds(content, g).at(-1)!;

  it('pays nothing below the top tier', () => {
    const state = withTotal(gem, top(gem).sub(1));
    const r = report();
    settleMastery(state, content, r);
    expect(state.cards.owned[card(gem)]).toBeUndefined();
    expect(state.mastery.heirloomsPaid).toEqual([]);
    expect(r.tierUps.some((u) => u.kind === 'worker_heirloom')).toBe(false);
  });

  it('pays the Heirloom once at the top tier, as a tier-up for the toast', () => {
    const state = withTotal(gem, top(gem));
    const r = report();
    settleMastery(state, content, r);
    expect(state.cards.owned[card(gem)]).toMatchObject({ tier: 'heirloom', stars: 1 });
    expect(state.mastery.heirloomsPaid).toEqual([gem]);
    const up = r.tierUps.find((u) => u.kind === 'worker_heirloom')!;
    expect(up).toMatchObject({ id: card(gem), gem });
    // a second settle, and a lot more harvest, pay nothing again
    state.mastery.harvested[gem] = top(gem).mul(10);
    const again = report();
    settleMastery(state, content, again);
    expect(again.tierUps.some((u) => u.kind === 'worker_heirloom')).toBe(false);
    expect(state.cards.owned[card(gem)]!.stars).toBe(1);
  });

  it('pays only the Heirloom of the gem that reached the top', () => {
    const state = withTotal(gem, top(gem));
    settleMastery(state, content);
    for (const g of GEMS.filter((x) => x !== gem)) {
      expect(state.cards.owned[card(g)]).toBeUndefined();
    }
  });

  it('pays a save that was already past the top (a settled tier, nothing paid)', () => {
    const state = withTotal(gem, top(gem).mul(5));
    state.mastery.gemTiers[gem] = gemThresholds(content, gem).length;
    settleMastery(state, content);
    expect(state.cards.owned[card(gem)]).toBeDefined();
  });

  it('gives a star when the Heirloom is already owned, and stops at the top star', () => {
    const state = withTotal(gem, top(gem));
    state.cards.owned[card(gem)] = newOwnedCard('heirloom');
    settleMastery(state, content);
    expect(state.cards.owned[card(gem)]!.stars).toBe(2);
    const full = withTotal(gem, top(gem));
    full.cards.owned[card(gem)] = { ...newOwnedCard('heirloom'), stars: MAX_STARS };
    settleMastery(full, content);
    expect(full.cards.owned[card(gem)]!.stars).toBe(MAX_STARS);
  });

  it('survives a save: the paid list is kept and nothing is paid twice after loading', () => {
    const state = withTotal(gem, top(gem));
    settleMastery(state, content);
    const loaded = readSave(createSaveText(state, 1000), content).state;
    expect(loaded.mastery.heirloomsPaid).toEqual([gem]);
    settleMastery(loaded, content);
    expect(loaded.cards.owned[card(gem)]!.stars).toBe(1);
  });

  it('reads the reward and its progress for the mastery panel', () => {
    const state = withTotal(gem, new Decimal(0));
    const info = gemMastery(state, content, gem);
    expect(info.reward).toMatchObject({ cardId: card(gem), earned: false });
    expect(info.reward!.progress).toBe(0);
    state.mastery.harvested[gem] = top(gem).div(2);
    expect(gemMastery(state, content, gem).reward!.progress).toBeGreaterThan(0.4);
    state.mastery.harvested[gem] = top(gem);
    settleMastery(state, content);
    expect(gemMastery(state, content, gem).reward).toMatchObject({ earned: true, progress: 1 });
  });

  it('shows the reward on the Details panel row of each gem', () => {
    const state = createInitialState(content);
    const entries = detailsView(state, content).flatMap((g) => g.entries);
    for (const g of GEMS) {
      const e = entries.find((x) => x.id === g);
      if (!e) continue; // a gem not shown yet
      expect(e.reward, g).toBeTruthy();
      expect(e.rewardProgress, g).toBe(0);
    }
  });
});

describe('save format 56 (worker Heirlooms by mastery)', () => {
  it('is format 56 or newer', () => {
    expect(CURRENT_SAVE_VERSION).toBeGreaterThanOrEqual(56);
  });

  it('opens a format 55 save with an empty paid list and changes no card', () => {
    const state = createInitialState(content);
    state.cards.owned['beetlejaw'] = newOwnedCard('heirloom');
    const parsed = JSON.parse(createSaveText(state, 5_000)) as {
      version: number;
      state: { mastery: Record<string, unknown> };
    };
    parsed.version = 55;
    delete parsed.state.mastery['heirloomsPaid'];
    const loaded = readSave(JSON.stringify(parsed), content);
    expect(loaded.state.mastery.heirloomsPaid).toEqual([]);
    expect(Object.keys(loaded.state.cards.owned).sort()).toEqual(
      Object.keys(state.cards.owned).sort(),
    );
    expect(loaded.state.cards.owned['beetlejaw']!.stars).toBe(1);
  });
});
