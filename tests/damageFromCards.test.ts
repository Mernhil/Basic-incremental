import { describe, expect, it } from 'vitest';
import { RANK_TIERS } from '../src/data';

/** The tiers a card can be pulled at (DESIGN.md §5 The tier is the rarity). */
const TIERS = ['wood', 'bronze', 'silver', 'gold', 'prismatic', 'mythic'] as const;
import {
  advance,
  advanceChunked,
  approxEq,
  baseDamage,
  cardBaseDamage,
  cardPower,
  cardStatPower,
  Decimal,
  effectiveDamage,
  fightingXpPerSecond,
  levelCap,
  newOwnedCard,
  xpToNextLevel,
  type GameState,
  type OwnedCard,
} from '../src/game';
import {
  bareState,
  constantRng,
  freshDamage,
  freshState,
  plainContent,
  withBossAttack,
  withBossHp,
  withDps,
} from './helpers';

/** The Root Warden pinned to an HP no test here finishes by accident. */
const content = withBossAttack(
  withBossHp(plainContent, 'mossy_cellar', 7.6e5),
  'mossy_cellar',
  0.6,
  10,
);

const rng = constantRng(0.5);
const rules = content.cardRules;
const mossy = content.dungeons[0]!;
const ember = content.dungeons[1]!;
const trial = content.trials[0]!;

/** Lifetime XP of a card: every level it has passed plus the XP held toward the next. */
function totalXp(owned: OwnedCard): Decimal {
  let sum = owned.xp;
  for (let level = 1; level < owned.level; level++) sum = sum.add(xpToNextLevel(content, level));
  return sum;
}

/** A game whose fighting main is `cardId` at the given rank (owned fresh). */
function leadWith(
  cardId: string,
  patch: Partial<OwnedCard> = {},
  state: GameState = freshState(),
): GameState {
  state.cards.owned[cardId] = { ...newOwnedCard(), ...patch };
  state.cards.loadouts.fighting = { slots: [cardId, null, null, null] };
  return state;
}

describe('base damage by rarity (DESIGN.md §5)', () => {
  it('follows the rarity ratios: 1, 2.5, 6.25, 15.625, 39.0625, 97.65625, 97.65625 times the Common value (Mythic = Void)', () => {
    const common = rules.baseDamage.wood;
    expect(common.gt(0)).toBe(true);
    const ratios = [1, 2.5, 6.25, 15.625, 39.0625, 97.65625, 97.65625];
    TIERS.forEach((rarity, i) => {
      expect(approxEq(rules.baseDamage[rarity], common.mul(ratios[i]!))).toBe(true);
    });
  });

  it('has the same ratios as base health', () => {
    for (const rarity of TIERS) {
      const damageRatio = rules.baseDamage[rarity].div(rules.baseDamage.wood);
      const healthRatio = rules.health[rarity].div(rules.health.wood);
      expect(approxEq(damageRatio, healthRatio)).toBe(true);
    }
  });
});

describe('fighting damage comes from the main card', () => {
  it('is the Common base damage for a fresh Ember Squire (Bronze ★1 Lv 1)', () => {
    const state = freshState();
    expect(baseDamage(state, content).eq(rules.baseDamage.wood)).toBe(true);
    expect(
      approxEq(effectiveDamage(state, content), freshDamage(rules.baseDamage.wood, content)),
    ).toBe(true);
  });

  it('follows the rarity of whichever card leads', () => {
    const epic = leadWith('storm_duelist');
    expect(baseDamage(epic, content).toNumber()).toBeCloseTo(rules.baseDamage.gold.toNumber()); // dagger ×1
    const legendary = leadWith('dawnblade_regent');
    // The greatsword's identity factor (DESIGN.md §5) is on top of the rarity's base.
    expect(baseDamage(legendary, content).toNumber()).toBeCloseTo(
      rules.baseDamage.prismatic.toNumber() * rules.weapons.greatsword.damage,
    );
  });

  it('grows with level, stars and tier through the base-stat power', () => {
    const owned = { ...newOwnedCard(), level: 11, stars: 3, tier: 'silver' as const };
    const state = leadWith('ember_squire', owned);
    const power = cardStatPower(content, owned);
    expect(power).toBeGreaterThan(1.5);
    expect(approxEq(baseDamage(state, content), rules.baseDamage.wood.mul(power))).toBe(true);
    expect(
      approxEq(cardBaseDamage(content, 'ember_squire', owned), rules.baseDamage.wood.mul(power)),
    ).toBe(true);
  });

  it('counts the level bump once: the pipeline adds nothing extra for a main with no damage bonus', () => {
    const owned = { ...newOwnedCard(), level: 11 };
    const state = leadWith('ember_squire', owned);
    // the Squire's own team bonus (+4% damage) grows with its power, like its damage
    const expected = rules.baseDamage.wood
      .mul(1 + rules.power.perLevel * 10)
      .mul(1 + (4 * cardPower(content, owned)) / 100);
    expect(approxEq(effectiveDamage(state, content), expected)).toBe(true);
  });

  it('sums the base damage of every loadout card: the four cards are equal', () => {
    const state = leadWith('ember_squire');
    const gold = newOwnedCard('gold');
    state.cards.owned['storm_duelist'] = gold;
    state.cards.loadouts.fighting.slots[1] = 'storm_duelist';
    // a fresh Gold card stands on its fresh stat step (power.fresh)
    const goldDamage = rules.baseDamage.gold.mul(cardStatPower(content, gold));
    expect(approxEq(baseDamage(state, content), rules.baseDamage.wood.add(goldDamage))).toBe(true);
  });

  it('keeps a small bare-hands damage when no card leads', () => {
    const state = bareState();
    expect(baseDamage(state, content).eq(content.combat.unarmedDamage)).toBe(true);
    expect(content.combat.unarmedDamage.lte(rules.baseDamage.wood)).toBe(true);
  });

  it('falls back to bare hands for an unknown main card', () => {
    const state = bareState();
    state.cards.loadouts.fighting = { slots: ['not_a_card', null, null, null] };
    expect(baseDamage(state, content).eq(content.combat.unarmedDamage)).toBe(true);
  });
});

describe('card XP from fighting time (DESIGN.md §5)', () => {
  it('pays per second fought, scaled by the dungeon tier like the kill XP', () => {
    const perSecond = fightingXpPerSecond(content, mossy);
    expect(perSecond.eq(rules.xp.perSecond)).toBe(true);
    const deeper = fightingXpPerSecond(content, ember);
    expect(approxEq(deeper, rules.xp.perSecond.mul(rules.xp.tierGrowth.pow(ember.tier - 1)))).toBe(
      true,
    );
  });

  it('gives every fighting card in the loadout XP for each second of a fight with no kill', () => {
    const state = freshState();
    state.cards.owned['stable_squire'] = newOwnedCard();
    state.cards.loadouts.fighting.slots[1] = 'stable_squire';
    const { state: after, report } = advance(state, content, 100_000, rng);
    expect(report.bossKills).toBe(0);
    const expected = rules.xp.perSecond.mul(100);
    for (const id of ['ember_squire', 'stable_squire']) {
      expect(approxEq(totalXp(after.cards.owned[id]!), expected)).toBe(true);
    }
  });

  it('gives nothing to cards outside the fighting loadout', () => {
    const state = freshState();
    state.cards.owned['storm_duelist'] = newOwnedCard('gold');
    const { state: after } = advance(state, content, 60_000, rng);
    expect(totalXp(after.cards.owned['storm_duelist']!).eq(0)).toBe(true);
  });

  it('adds the per-kill bonus on top of the time', () => {
    // A kill every 3 s: three kills in 10 s, with the time still fought.
    const strong = withDps(mossy.boss.hp.div(3), content);
    const { state: after, report } = advance(freshState(), strong, 10_000, rng);
    expect(report.bossKills).toBe(3);
    const expected = rules.xp.perSecond.mul(10).add(rules.xp.perKill.mul(3));
    expect(approxEq(totalXp(after.cards.owned['ember_squire']!), expected)).toBe(true);
  });

  it('does not pay while the loadout is knocked out', () => {
    const state = freshState();
    state.combat.knockoutSeconds = 30;
    state.combat.cardDamage = { ember_squire: new Decimal(1e6) };
    const rest = advance(state, content, 20_000, rng).state;
    expect(totalXp(rest.cards.owned['ember_squire']!).eq(0)).toBe(true);
    expect(rest.combat.knockoutSeconds).toBeCloseTo(10);
    // 10 s of knockout left, then 15 s of fighting.
    const back = advance(rest, content, 25_000, rng).state;
    expect(approxEq(totalXp(back.cards.owned['ember_squire']!), rules.xp.perSecond.mul(15))).toBe(
      true,
    );
  });

  it('does not pay when nothing is being fought', () => {
    const state = freshState();
    state.activeDungeonId = null;
    const after = advance(state, content, 60_000, rng).state;
    expect(totalXp(after.cards.owned['ember_squire']!).eq(0)).toBe(true);
  });

  it('pays in the special dungeon too', () => {
    const state = freshState();
    state.clearedDungeons = [ember.id];
    state.activeDungeonId = trial.id;
    const after = advance(state, content, 20_000, rng).state;
    expect(totalXp(after.cards.owned['ember_squire']!).gt(0)).toBe(true);
    expect(approxEq(totalXp(after.cards.owned['ember_squire']!), rules.xp.perSecond.mul(20))).toBe(
      true,
    );
  });

  it('is the same offline (one long step) as online (many small ones)', () => {
    const start = freshState();
    const long = advance(start, content, 600_000, rng).state;
    const short = advanceChunked(start, content, 600_000, rng, 250).state;
    const a = long.cards.owned['ember_squire']!;
    const b = short.cards.owned['ember_squire']!;
    expect(a.level).toBe(b.level);
    expect(approxEq(totalXp(a), totalXp(b))).toBe(true);
    expect(a.level).toBeGreaterThan(1);
  });

  it('leaves production cards on XP per unit harvested', () => {
    const state = freshState();
    const after = advance(state, content, 60_000, rng).state;
    // Oak makes 1 gem/s: the Feller earns perUnit.logging per gem, whatever the fights do.
    const feller = totalXp(after.cards.owned['apprentice_feller']!);
    expect(feller.gte(rules.xp.perUnit.logging.mul(60))).toBe(true);
  });
});

describe('level caps by tier only (DESIGN.md §5)', () => {
  it('is 20 / 40 / 60 / 80 / 100 / 120 / 140 from Wood to the Heirloom', () => {
    const caps = [20, 40, 60, 80, 100, 120, 140];
    RANK_TIERS.forEach((tier, i) => {
      expect(levelCap(content, { tier, stars: 1 }), tier).toBe(caps[i]);
    });
  });

  it('does not grow with stars', () => {
    for (const tier of RANK_TIERS) {
      const caps = [1, 2, 3, 4, 5, 6].map((stars) => levelCap(content, { tier, stars }));
      expect(new Set(caps).size).toBe(1);
    }
  });

  it('stops a card at its tier cap whatever its stars', () => {
    const state = leadWith('ember_squire', { level: 20, stars: 6, xp: new Decimal(5) });
    const after = advance(state, content, 120_000, rng).state;
    const squire = after.cards.owned['ember_squire']!;
    expect(squire.level).toBe(20);
    expect(squire.xp.eq(0)).toBe(true);
  });
});
