import { describe, expect, it } from 'vitest';
import { loadContent, RANK_TIERS } from '../src/data';
import { tierStepAt } from '../src/game';
import { matchup } from '../scripts/sim/matchups';

/** Rules of the balance run (DESIGN.md §14) checked on the shipped numbers. */
const shipped = loadContent();

describe('shipped balance (DESIGN.md §5, §6, §14)', () => {
  it('keeps each tier a full step over the one below: at least ★6 over ★1', () => {
    const { statTier, starMultiplier } = shipped.cardRules.power;
    const star6 = starMultiplier[starMultiplier.length - 1]!;
    for (let i = 1; i < RANK_TIERS.length; i++) {
      const below = RANK_TIERS[i - 1]!;
      const tier = RANK_TIERS[i]!;
      expect(statTier[tier] / statTier[below], tier).toBeGreaterThanOrEqual(star6);
    }
  });

  it("brings a card's strength in with its levels (DESIGN.md §5 Strength comes with the card's levels)", () => {
    const { statTier, fresh } = shipped.cardRules.power;
    const caps = shipped.cardRules.levelCaps;
    const at = (tier: (typeof RANK_TIERS)[number], level: number): number =>
      tierStepAt(shipped, statTier, fresh.statTier, tier, level);
    // a card starts on its tier's fresh step and reaches its full step at its own level cap
    for (const tier of RANK_TIERS.slice(0, 6)) {
      expect(at(tier, 1), tier).toBeCloseTo(fresh.statTier[tier]);
      expect(at(tier, caps[tier]), tier).toBeCloseTo(statTier[tier]);
      expect(fresh.statTier[tier], tier).toBeLessThanOrEqual(statTier[tier]);
      for (let level = 2; level <= caps[tier]; level++) {
        expect(at(tier, level), `${tier} ${level}`).toBeGreaterThanOrEqual(at(tier, level - 1));
      }
    }
    expect(at('wood', 1)).toBe(statTier.wood);
    // an Heirloom has its own fixed step
    expect(at('heirloom', 1)).toBe(statTier.heirloom);
    expect(at('heirloom', 99)).toBe(statTier.heirloom);
  });

  it('starts a fresh higher tier about as strong as a max-level card of the tier below (DESIGN.md "A higher tier clearly beats the tier below")', () => {
    // four-card teams through the game's own duel code (scripts/sim/matchups.ts), power = dps x health
    const { levelCaps } = shipped.cardRules;
    for (let i = 1; i < RANK_TIERS.length; i++) {
      const tier = RANK_TIERS[i]!;
      const below = RANK_TIERS[i - 1]!;
      const lo = { tier: below, stars: 5, level: levelCaps[below] };
      const fresh = matchup({ tier, stars: 1, level: 1 }, lo);
      expect(fresh.ratio, `${tier} fresh`).toBeGreaterThanOrEqual(0.9);
      expect(fresh.ratio, `${tier} fresh`).toBeLessThanOrEqual(1.1);
      // and it clearly beats it by the middle of its levels
      const mid = matchup({ tier, stars: 1, level: Math.round(levelCaps[tier] / 2) }, lo);
      expect(mid.ratio, `${tier} mid`).toBeGreaterThanOrEqual(1.5);
      expect(mid.winA, `${tier} mid`).toBe(1);
    }
  }, 60_000);

  it('pays more of everything on a harder tier: Money per HP, wage, card XP and materials', () => {
    const { hard, nightmare } = shipped.combat.difficulties;
    // Purses follow HP and a harder tier pays half as much again (DESIGN.md §6 Deeper pays more).
    expect(hard.purse / hard.hp).toBeCloseTo(1.5, 9);
    expect(nightmare.purse / nightmare.hp).toBeCloseTo(1.5 * 1.5, 9);
    for (const key of ['wage', 'xp', 'material'] as const) {
      expect(hard[key], key).toBeGreaterThan(1);
      expect(nightmare[key], key).toBeGreaterThan(hard[key]);
    }
    expect(nightmare.hp).toBeGreaterThan(hard.hp);
  });

  it('puts every dungeon boss above the one before it', () => {
    const hp = shipped.dungeons.map((d) => d.boss.hp.toNumber());
    for (let i = 1; i < hp.length; i++) expect(hp[i]!).toBeGreaterThan(hp[i - 1]!);
  });
});
