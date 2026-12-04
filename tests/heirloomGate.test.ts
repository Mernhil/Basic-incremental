import { cardStyle } from '../src/data';
import { describe, expect, it } from 'vitest';
import {
  ascend,
  buyHeirloomNode,
  cardCost,
  cardSkill,
  collectModifiers,
  createSaveText,
  createSeededRng,
  Decimal,
  heirloomCards,
  openHeirloomGate,
  pickHeirloomDoor,
  heirloomPoints,
  heirloomScrollsForAscension,
  heirloomScrollsForClear,
  heirloomTreeInfo,
  heirloomTreeModifiers,
  newOwnedCard,
  readSave,
  respecHeirloomTree,
  stageChest,
  statValue,
  weaponCircles,
  type GameState,
} from '../src/game';
import { constantRng, content, freshState, openAscension } from './helpers';

const gate = content.heirlooms.gate;
const scrolls = (state: GameState, n: number): GameState => {
  state.resources['heirloom_scroll'] = new Decimal(n);
  return state;
};
const ownHeirloom = (state: GameState, id: string, stars = 1, level = 1): GameState => {
  state.cards.owned[id] = { ...newOwnedCard(), tier: 'heirloom', stars, level };
  return state;
};

describe('the 34 Heirlooms (DESIGN.md §5 Heirlooms)', () => {
  it('lists one Heirloom card per item type, in the shared type order', () => {
    const list = heirloomCards(content);
    expect(list).toHaveLength(34);
    // a type's Dragon Heirloom first, then its Leviathan one (batch 2), then its Wildwood one(s)
    expect(list.slice(0, 6).map((c) => c.name)).toEqual([
      'Solaris',
      'Auroratusk',
      'Antlerblade',
      'Grimhowl',
      'Maelfang',
      'Elderbark',
    ]);
    // each leans to the side the user picked (2026-11-14): its card's rarity is Mythic or Void
    const dragon = list.filter((c) => !c.batch);
    expect(dragon.map((c) => `${c.name}:${cardStyle(c)}`)).toEqual([
      'Solaris:mythic',
      'Grimhowl:void',
      'Skypiercer:mythic',
      'Sunrider:mythic',
      'Nightsting:void',
      'Grave Anvil:void',
      'Starweaver:mythic',
      'Soulwell:void',
      'Last Breath:void',
      'Heartdelver:mythic',
      'Elderwarden:mythic',
    ]);
    // Leviathan (user, 2026-11-14): sword, spear, lance, bow, pickaxe and logging axe lean light
    const leviathan = list.filter((c) => c.batch === 'leviathan');
    expect(leviathan.map((c) => `${c.name}:${cardStyle(c)}`)).toEqual([
      'Auroratusk:mythic',
      'Maelfang:void',
      'Bluestrike:mythic',
      'Pearlrider:mythic',
      'Venomplume:void',
      'Clawbreaker:void',
      'Mantaglide:mythic',
      'Dreadbloom:void',
      'Coilreaper:void',
      'Prismstrike:mythic',
      'Eldershell:mythic',
    ]);
    for (const c of list) expect(content.heirloomTreeByCard.has(c.id), c.id).toBe(true);
  });

  it('costs 18 in the loadout and is never in a portal pool', () => {
    expect(cardCost(content, 'solaris')).toBe(18);
    const pooled = new Set(content.portals.flatMap((p) => p.pool.map((e) => e.itemId)));
    for (const c of heirloomCards(content)) expect(pooled.has(c.id)).toBe(false);
  });
});

describe('the Heirloom Gate: three doors (DESIGN.md, Gate Heirlooms come from the Spire)', () => {
  it('costs 10 Heirloom Scrolls and refuses without them', () => {
    expect(openHeirloomGate(freshState(), content, constantRng(0.5))).toEqual({
      ok: false,
      reason: 'unaffordable',
    });
    const r = openHeirloomGate(scrolls(freshState(), 10), content, constantRng(0.5));
    expect(r.ok && r.state.resources['heirloom_scroll']!.toNumber()).toBe(0);
    const left = openHeirloomGate(scrolls(freshState(), 14), content, constantRng(0.5));
    expect(left.ok && left.state.resources['heirloom_scroll']!.toNumber()).toBe(4);
  });

  it('opens three different Gate Heirlooms and keeps them until one is taken', () => {
    const r = openHeirloomGate(scrolls(freshState(), 10), content, createSeededRng(3));
    if (!r.ok) throw new Error(r.reason);
    expect(r.doors).toHaveLength(gate.doors);
    expect(new Set(r.doors).size).toBe(gate.doors);
    const gateIds = new Set(heirloomCards(content).map((c) => c.id));
    for (const id of r.doors) expect(gateIds.has(id)).toBe(true);
    expect(r.state.heirlooms.doors).toEqual(r.doors);
    expect(r.state.heirlooms.pulls).toBe(1);
    // nothing is owned yet: the doors only show them
    for (const id of r.doors) expect(r.state.cards.owned[id]).toBeUndefined();
    // a second pull waits for the first pick
    const again = openHeirloomGate(scrolls(r.state, 10), content, createSeededRng(4));
    expect(again).toEqual({ ok: false, reason: 'doors-open' });
  });

  it('gives the whole Heirloom the player picks, at ★1, and shuts the doors', () => {
    const open = openHeirloomGate(scrolls(freshState(), 10), content, createSeededRng(3));
    if (!open.ok) throw new Error(open.reason);
    const pick = open.doors[1]!;
    const r = pickHeirloomDoor(open.state, content, pick);
    if (!r.ok) throw new Error(r.reason);
    expect(r.result).toMatchObject({ cardId: pick, unlocked: true, stars: 1, starGained: false });
    expect(r.state.cards.owned[pick]).toMatchObject({ tier: 'heirloom', stars: 1, level: 1 });
    expect(r.state.heirlooms.doors).toBeNull();
    // the other two doors give nothing
    for (const id of open.doors.filter((d) => d !== pick))
      expect(r.state.cards.owned[id]).toBeUndefined();
  });

  it('refuses a card that is not behind a door, or a pick with no doors open', () => {
    expect(pickHeirloomDoor(freshState(), content, 'solaris')).toEqual({
      ok: false,
      reason: 'no-doors',
    });
    const open = openHeirloomGate(scrolls(freshState(), 10), content, createSeededRng(3));
    if (!open.ok) throw new Error(open.reason);
    const other = heirloomCards(content).find((c) => !open.doors.includes(c.id))!;
    expect(pickHeirloomDoor(open.state, content, other.id)).toEqual({
      ok: false,
      reason: 'not-a-door',
    });
  });

  it('gives a star for a repeat, and card shards at the top star', () => {
    const state = ownHeirloom(scrolls(freshState(), 10), 'solaris', 2);
    state.heirlooms.doors = ['solaris', 'grimhowl', 'skypiercer'];
    const r = pickHeirloomDoor(state, content, 'solaris');
    if (!r.ok) throw new Error(r.reason);
    expect(r.result).toMatchObject({ unlocked: false, starGained: true, stars: 3 });
    expect(r.state.cards.owned['solaris']!.stars).toBe(3);
    const top = ownHeirloom(freshState(), 'solaris', 6);
    top.heirlooms.doors = ['solaris', 'grimhowl', 'skypiercer'];
    const t = pickHeirloomDoor(top, content, 'solaris');
    if (!t.ok) throw new Error(t.reason);
    expect(t.result).toMatchObject({ unlocked: false, starGained: false, stars: 6 });
    expect(t.state.cards.shards).toBe(gate.cardShardsAtTop);
  });

  it('shows Heirlooms that can still grow before the ones at the top star', () => {
    const state = scrolls(freshState(), 10);
    const all = heirloomCards(content);
    // all but two are at ★6: the doors must hold those two and one more
    for (const c of all.slice(2)) ownHeirloom(state, c.id, 6);
    const r = openHeirloomGate(state, content, createSeededRng(9));
    if (!r.ok) throw new Error(r.reason);
    expect(r.doors).toContain(all[0]!.id);
    expect(r.doors).toContain(all[1]!.id);
  });

  it('keeps the open doors, trees and scrolls through an Ascension', () => {
    const state = ownHeirloom(scrolls(freshState(), 4), 'solaris', 2);
    state.heirlooms = {
      pulls: 40,
      doors: ['grimhowl', 'skypiercer', 'sunrider'],
      trees: { solaris: ['root'] },
    };
    state.mastery.harvested['oak_gem'] = new Decimal(1e14);
    openAscension(state);
    const result = ascend(state, content);
    if (!result.ok) throw new Error(result.reason);
    expect(result.state.heirlooms).toEqual(state.heirlooms);
    expect(result.state.resources['heirloom_scroll']!.toNumber()).toBe(4);
  });
});

describe('Heirloom Scrolls (DESIGN.md §3 Where Heirloom Scrolls come from)', () => {
  const s = content.heirlooms.scrolls;
  it('pays the Nightmare last-floor boss: its first win, then a little a kill', () => {
    expect(heirloomScrollsForClear(content, 'nightmare', 'boss', 60, true, 1)).toEqual(
      s.nightmareBossFirstWin,
    );
    expect(heirloomScrollsForClear(content, 'nightmare', 'boss', 60, false, 250).toNumber()).toBe(
      s.nightmareBossKill.mul(250).toNumber(),
    );
    expect(heirloomScrollsForClear(content, 'hard', 'boss', 60, true, 1).toNumber()).toBe(0);
    expect(heirloomScrollsForClear(content, 'nightmare', 'miniboss', 10, true, 1).toNumber()).toBe(
      0,
    );
  });

  it('pays every tenth endless depth the first time, and the Nightmare Mythic chest', () => {
    expect(heirloomScrollsForClear(content, 'endless', 'wave', 20, true, 1)).toEqual(
      s.endlessDepth,
    );
    expect(heirloomScrollsForClear(content, 'endless', 'wave', 21, true, 1).toNumber()).toBe(0);
    expect(heirloomScrollsForClear(content, 'endless', 'wave', 20, false, 1).toNumber()).toBe(0);
    const top = content.combat.stageStars.chests.rewards[0]!.amounts.length;
    const chest = stageChest(content, 'nightmare', top);
    expect(chest.find((p) => p.resource === 'heirloom_scroll')?.amount).toEqual(
      s.nightmareMythicChest,
    );
    expect(stageChest(content, 'hard', top).some((p) => p.resource === 'heirloom_scroll')).toBe(
      false,
    );
  });

  it('pays each Ascension from the third', () => {
    expect(heirloomScrollsForAscension(content, 2).toNumber()).toBe(0);
    expect(heirloomScrollsForAscension(content, 3)).toEqual(s.ascension);
  });
});

describe('Heirloom trees (DESIGN.md §10 Heirloom trees)', () => {
  it('earns a point a star and one at Lv 35, 70, 105 and 140: 10 at ★6 Lv 140', () => {
    expect(heirloomPoints(content, undefined)).toBe(0);
    expect(heirloomPoints(content, { ...newOwnedCard(), tier: 'heirloom', stars: 1 })).toBe(1);
    expect(
      heirloomPoints(content, { ...newOwnedCard(), tier: 'heirloom', stars: 3, level: 70 }),
    ).toBe(5);
    expect(
      heirloomPoints(content, { ...newOwnedCard(), tier: 'heirloom', stars: 6, level: 140 }),
    ).toBe(10);
    for (const tree of content.heirlooms.trees) {
      expect(
        tree.nodes.reduce((a, n) => a + n.cost, 0),
        tree.card,
      ).toBe(10);
    }
  });

  it('buys along a path, refuses without points or the node before, and respecs for free', () => {
    let state = ownHeirloom(freshState(), 'skypiercer', 2);
    const buy = (node: string) => buyHeirloomNode(state, content, 'skypiercer', node);
    expect(buy('small_a')).toEqual({ ok: false, reason: 'locked' });
    const root = buy('root');
    if (!root.ok) throw new Error(root.reason);
    state = root.state;
    expect(buy('root')).toEqual({ ok: false, reason: 'bought' });
    const small = buy('small_a');
    if (!small.ok) throw new Error(small.reason);
    state = small.state;
    expect(buy('small_b')).toEqual({ ok: false, reason: 'points' });
    expect(heirloomTreeInfo(state, content, 'skypiercer')).toMatchObject({ earned: 2, free: 0 });
    state = respecHeirloomTree(state, 'skypiercer');
    expect(heirloomTreeInfo(state, content, 'skypiercer')).toMatchObject({ spent: 0, free: 2 });
    expect(buyHeirloomNode(freshState(), content, 'skypiercer', 'root')).toEqual({
      ok: false,
      reason: 'not-owned',
    });
  });

  it('acts only while the Heirloom is at work', () => {
    const state = ownHeirloom(freshState(), 'skypiercer', 6, 140);
    state.heirlooms.trees['skypiercer'] = ['root', 'small_a', 'large_a'];
    expect(heirloomTreeModifiers(state, content)).toEqual([]);
    state.cards.loadouts.fighting.slots[1] = 'skypiercer';
    const mods = heirloomTreeModifiers(state, content);
    expect(mods.map((m) => m.source.id)).toEqual([
      'skypiercer:root',
      'skypiercer:small_a',
      'skypiercer:large_a',
    ]);
    const crit = (s: GameState) =>
      statValue('combat.critChance', 0, collectModifiers(s, content)).toNumber();
    const without = structuredClone(state);
    without.heirlooms.trees = {};
    expect(crit(state) - crit(without)).toBeCloseTo(0.05, 6);
  });

  it('adds signature power on top of its own signature while it leads', () => {
    const state = ownHeirloom(freshState(), 'grave_anvil', 6, 140);
    state.heirlooms.trees['grave_anvil'] = ['root', 'small_a', 'large_a', 'capstone'];
    state.cards.loadouts.fighting.slots[0] = 'grave_anvil';
    const power = statValue('burst.power', 1, collectModifiers(state, content), {
      job: 'fighting',
    });
    // The hammer's ×30, +2 (small), +4 (large) and +15 (Grave Toll).
    expect(power.toNumber()).toBe(51);
  });

  it('gives the capstone duel skill in place of the type skill while it is bought', () => {
    const state = ownHeirloom(freshState(), 'soulwell', 6, 140);
    const type = cardSkill(content, 'soulwell', state).id;
    state.heirlooms.trees['soulwell'] = ['root', 'small_a', 'large_a', 'capstone'];
    expect(type).not.toBe('soul_drain');
    expect(cardSkill(content, 'soulwell', state).id).toBe('soul_drain');
  });
});

describe('weapon circles (DESIGN.md §10 Hidden weapon circles)', () => {
  it('open the keystone step at ★6 of Mythic or Void, or with an Heirloom of the type', () => {
    const state = freshState();
    state.cards.owned['core_titan'] = { ...newOwnedCard(), tier: 'mythic', stars: 5 };
    const step = (s: GameState) =>
      weaponCircles(s, content).find((c) => c.kind === 'pickaxe')!.step;
    expect(step(state)).toBe('mythic');
    state.cards.owned['core_titan']!.stars = 6;
    expect(step(state)).toBe('heirloom');
    const other = ownHeirloom(freshState(), 'heartdelver');
    expect(step(other)).toBe('heirloom');
  });
});

describe('save format 30 (DESIGN.md §5 Saves keep their Heirlooms)', () => {
  /** A format 29 save with cards at the old Heirloom tier. */
  function v29Save(): string {
    const state = freshState();
    state.cards.owned['seraph_lancer'] = { ...newOwnedCard(), tier: 'mythic', stars: 1, level: 1 };
    const other = content.cards.find(
      (c) => c.item.kind === 'lance' && cardStyle(c) === 'mythic' && c.heirloomArt,
    )!;
    state.cards.owned[other.id] = { ...newOwnedCard(), tier: 'mythic', stars: 1, level: 1 };
    const envelope = JSON.parse(createSaveText(state, 1000)) as {
      version: number;
      state: Record<string, unknown> & {
        cards: { owned: Record<string, Record<string, unknown>> };
      };
    };
    envelope.version = 29;
    delete envelope.state['heirlooms'];
    Object.assign(envelope.state.cards.owned['seraph_lancer']!, {
      tier: 'heirloom',
      stars: 4,
      level: 130,
      xp: '55',
    });
    Object.assign(envelope.state.cards.owned[other.id]!, { tier: 'heirloom', stars: 2, level: 90 });
    return JSON.stringify(envelope);
  }

  it('puts the card back at Mythic ★6 and makes its Heirloom its own card', () => {
    const { state } = readSave(v29Save(), content);
    expect(state.cards.owned['seraph_lancer']).toMatchObject({
      tier: 'mythic',
      stars: 6,
      level: 120,
    });
    expect(state.cards.owned['seraph_lancer']!.xp.toNumber()).toBe(0);
    // Sunrider is the Mythic lance's Heirloom: ★4 from Seraph Lancer; the other lance's ★2 adds
    // its two stars (no shards any more).
    expect(state.cards.owned['sunrider']).toMatchObject({ tier: 'heirloom', stars: 6, level: 130 });
    expect(state.heirlooms).toMatchObject({ doors: null, pulls: 0, trees: {} });
  });

  it('round-trips the Heirloom state', () => {
    const state = ownHeirloom(freshState(), 'solaris', 3, 40);
    state.heirlooms = {
      pulls: 70,
      doors: ['solaris', 'grimhowl', 'skypiercer'],
      trees: { solaris: ['root', 'small_b'] },
    };
    const { state: again } = readSave(createSaveText(state, 5), content);
    expect(again.heirlooms).toEqual(state.heirlooms);
    expect(again.cards.owned['solaris']).toMatchObject({ tier: 'heirloom', stars: 3, level: 40 });
  });
});
