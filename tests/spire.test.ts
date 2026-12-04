import { describe, expect, it } from 'vitest';
import {
  Decimal,
  collectModifiers,
  initialProgress,
  modeView,
  newOwnedCard,
  spireFloor,
  spireModifiers,
  spireOpen,
  spireScrollsFor,
  trySpire,
  fightSpireFloor,
  type GameState,
} from '../src/game';
import type { Content } from '../src/data';
import { content, freshState } from './helpers';

/** The Spire (DESIGN.md: Gate Heirlooms come from the Spire): the rules, not the tuning. */

const SWORDS = ['prism_paladin', 'gilded_knight', 'mirror_cavalier', 'rainbow_sniper'];
const spire = content.spire;

/** A state with the Spire open and a team in its own loadout (not the Dungeons one). */
function climber(open = true): GameState {
  const state = freshState();
  for (const id of SWORDS) {
    state.cards.owned[id] = { ...newOwnedCard(content.cardById.get(id)!.tier), skillOpen: true };
  }
  state.cards.modes.spire = { slots: [...SWORDS] };
  state.cards.loadouts.fighting = { slots: [null, null, null, null] };
  if (open) openSpire(state);
  return state;
}

/** Every floor of the first dungeon beaten on the difficulties up to `top`. */
function openSpire(state: GameState, top: 'normal' | 'hard' | 'nightmare' = 'nightmare'): void {
  const d = content.dungeons[0]!;
  const progress = (state.combat.floors[d.id] ??= initialProgress());
  for (const difficulty of ['normal', 'hard', 'nightmare'] as const) {
    progress.tiers[difficulty] = { floor: d.floors, best: d.floors, record: d.floors };
    if (difficulty === top) break;
  }
}

/** The content with the Spire's numbers set (a floor that is easy, or not). */
function withSpire(change: Partial<Content['spire']>): Content {
  return { ...content, spire: { ...content.spire, ...change } };
}
const soft = (): Content =>
  withSpire({
    base: { hp: new Decimal(1000), attack: new Decimal(1), intervalSeconds: 2.5 },
    growth: { hp: 1, attack: 1 },
  });
const brutal = (): Content =>
  withSpire({
    base: { hp: new Decimal('1e30'), attack: new Decimal('1e20'), intervalSeconds: 1 },
  });

describe('the Spire data', () => {
  it('has fixed floors, a rule every 5th and a guardian every 10th', () => {
    expect(spire.ruleEvery).toBe(5);
    expect(spire.guardianEvery).toBe(10);
    expect(spireFloor(content, 4).rule).toBeNull();
    expect(spireFloor(content, 5).rule).not.toBeNull();
    expect(spireFloor(content, 5).guardian).toBe(false);
    expect(spireFloor(content, 10).guardian).toBe(true);
    expect(spireFloor(content, 10).rule).not.toBeNull();
    expect(spireFloor(content, 20).guardian).toBe(true);
  });

  it('gets harder every floor, and a guardian is harder than the floor under it', () => {
    for (let f = 2; f <= 30; f++) {
      // a floor above a guardian is compared with the floor under the guardian
      const below = spireFloor(content, f - 1).guardian ? f - 2 : f - 1;
      if (below < 1) continue;
      expect(spireFloor(content, f).hp.gt(spireFloor(content, below).hp)).toBe(true);
      expect(spireFloor(content, f).attack.gt(spireFloor(content, below).attack)).toBe(true);
    }
    expect(spireFloor(content, 10).hp.gt(spireFloor(content, 9).hp.mul(spire.growth.hp))).toBe(
      true,
    );
  });

  it('uses the same rules again in order, with answers from the effect words', () => {
    const ruleAt = (f: number) => spireFloor(content, f).rule!.id;
    expect(ruleAt(5)).toBe(spire.rules[0]!.id);
    expect(ruleAt(10)).toBe(spire.rules[1 % spire.rules.length]!.id);
    expect(ruleAt(5 * (spire.rules.length + 1))).toBe(spire.rules[0]!.id);
    for (const r of spire.rules) expect(r.trick.answer.length).toBeGreaterThan(0);
  });

  it('pays 1 Heirloom Scroll a floor and 5 for a guardian', () => {
    expect(spireScrollsFor(content, 3).toNumber()).toBe(1);
    expect(spireScrollsFor(content, 9).toNumber()).toBe(1);
    expect(spireScrollsFor(content, 10).toNumber()).toBe(5);
    expect(spireScrollsFor(content, 30).toNumber()).toBe(5);
  });
});

describe('opening the Spire', () => {
  it('stays shut until a Nightmare last-floor boss is beaten', () => {
    expect(spireOpen(freshState(), content)).toBe(false);
    expect(spireOpen(climber(), content)).toBe(true);
    const hard = freshState();
    openSpire(hard, 'hard');
    expect(spireOpen(hard, content)).toBe(false);
  });

  it('refuses a try while shut, with no team, or past the next floor', () => {
    const shut = climber(false);
    expect(trySpire(shut, content, 1)).toEqual({ ok: false, reason: 'locked' });
    const empty = climber();
    empty.cards.modes.spire = { slots: [null, null, null, null] };
    expect(trySpire(empty, content, 1)).toEqual({ ok: false, reason: 'no-team' });
    expect(trySpire(climber(), soft(), 2)).toEqual({ ok: false, reason: 'too-high' });
    expect(trySpire(climber(), soft(), 0)).toEqual({ ok: false, reason: 'unknown' });
    expect(trySpire(climber(), soft(), spire.floors + 1)).toEqual({ ok: false, reason: 'unknown' });
  });
});

describe('the Spire team', () => {
  it('is its own loadout, and the fight reads that team, not the Dungeons one', () => {
    const state = climber();
    const view = modeView(state, 'spire');
    expect(view.cards.loadouts.fighting.slots).toEqual(SWORDS);
    expect(collectModifiers(view, content).length).toBeGreaterThan(0);
    expect(spireModifiers(state, content).length).toBeGreaterThan(0);
  });
});

describe('climbing', () => {
  it('pays 1 Heirloom Scroll for the first win of a floor, once, and moves the best floor', () => {
    const state = climber();
    const r = trySpire(state, soft(), 1);
    if (!r.ok) throw new Error(r.reason);
    expect(r.result.fight.killed).toBe(true);
    expect(r.result.scrolls.toNumber()).toBe(1);
    expect(r.state.spire.best).toBe(1);
    expect(r.state.resources['heirloom_scroll']!.toNumber()).toBe(1);
    // the same floor again: a win, no scroll
    const again = trySpire(r.state, soft(), 1);
    if (!again.ok) throw new Error(again.reason);
    expect(again.result.scrolls.toNumber()).toBe(0);
    expect(again.state.resources['heirloom_scroll']!.toNumber()).toBe(1);
    expect(again.state.spire.best).toBe(1);
  });

  it('pays 5 for a guardian floor', () => {
    const state = climber();
    state.spire.best = 9;
    const r = trySpire(state, soft(), 10);
    if (!r.ok) throw new Error(r.reason);
    expect(r.result.scrolls.toNumber()).toBe(5);
    expect(r.state.spire.best).toBe(10);
  });

  it('pays nothing and keeps the best floor on a loss; the state is not otherwise changed', () => {
    const state = climber();
    const r = trySpire(state, brutal(), 1);
    if (!r.ok) throw new Error(r.reason);
    expect(r.result.fight.killed).toBe(false);
    expect(r.result.scrolls.toNumber()).toBe(0);
    expect(r.state.spire.best).toBe(0);
    expect(r.state.resources['heirloom_scroll']?.toNumber() ?? 0).toBe(0);
  });

  it('plays an earlier floor again with no pay, and the same team always gets the same result', () => {
    const state = climber();
    state.spire.best = 6;
    const a = fightSpireFloor(state, soft(), spireModifiers(state, soft()), 3)!;
    const b = fightSpireFloor(state, soft(), spireModifiers(state, soft()), 3)!;
    expect(a.seconds).toBe(b.seconds);
    expect(a.dealt.eq(b.dealt)).toBe(true);
    const r = trySpire(state, soft(), 3);
    if (!r.ok) throw new Error(r.reason);
    expect(r.result.scrolls.toNumber()).toBe(0);
    expect(r.state.spire.best).toBe(6);
  });

  it('cannot go past the last floor', () => {
    const state = climber();
    state.spire.best = spire.floors;
    expect(trySpire(state, soft(), spire.floors + 1)).toEqual({ ok: false, reason: 'unknown' });
  });
});

describe('floor rules use the raid tricks', () => {
  it('a floor rule changes the fight: Stoneskin soaks damage that Expose would not', () => {
    const state = climber();
    state.spire.best = 4;
    const c = soft();
    const plain = fightSpireFloor(state, c, spireModifiers(state, c), 4)!;
    const ruled = fightSpireFloor(state, c, spireModifiers(state, c), 5)!;
    expect(plain.trick.kind).toBe('rage');
    expect(ruled.trick.kind).toBe(spire.rules[0]!.trick.kind);
    // same HP and attack on both floors (growth 1): the rule alone slows the kill
    expect(ruled.seconds).toBeGreaterThanOrEqual(plain.seconds);
  });
});
