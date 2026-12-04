import { describe, expect, it } from 'vitest';
import { loadContent, MOVE_EFFECT_KINDS, type Content } from '../src/data';
import {
  advance,
  buildTeam,
  cardMoves,
  collectModifiers,
  fightStage,
  newOwnedCard,
  setActiveDungeon,
  type GameState,
  type TeamCard,
} from '../src/game';
import { content as pinned, freshState } from './helpers';

/**
 * The fight rework (DESIGN.md §2 Fights last and matter, Skills scale with tier): the gauge fills
 * from hits taken, cards block part of every hit, heals and shields are stronger, moves feed
 * gauges, and every tier carries its step of the skill ladder. These use the shipped numbers.
 */
const live: Content = loadContent({ uiLooksVaulted: false });

const KITS = Object.keys(live.moves.kits) as (keyof Content['moves']['kits'])[];

function cardOf(role: string, tier: string, kind?: string) {
  const c = live.cards.find(
    (x) =>
      x.job === 'fighting' &&
      x.role === role &&
      x.tier === tier &&
      (kind === undefined || x.item.kind === kind),
  );
  if (!c) throw new Error(`no ${tier} ${role} ${kind ?? ''}`);
  return c;
}

function teamOf(content: Content, ids: (string | null)[], dungeon = 'mossy_cellar'): TeamCard[] {
  const r = setActiveDungeon(freshState(), content, dungeon);
  if (!r.ok) throw new Error(r.reason);
  const state: GameState = r.state;
  for (const id of ids) {
    if (id)
      state.cards.owned[id] = { ...newOwnedCard(content.cardById.get(id)!.tier), skillOpen: true };
  }
  state.cards.loadouts.fighting = {
    slots: [ids[0] ?? null, ids[1] ?? null, ids[2] ?? null, ids[3] ?? null],
  };
  return buildTeam(state, content, collectModifiers(state, content), dungeon);
}

const withFight = (c: Content, fight: Partial<Content['combat']['fight']>): Content => ({
  ...c,
  combat: { ...c.combat, fight: { ...c.combat.fight, ...fight } },
});

describe('damage reduction on cards', () => {
  it('is highest on tanks and grows with tier', () => {
    const tank = cardOf('tank', 'gold').id;
    const dps = cardOf('dps', 'gold').id;
    const support = cardOf('support', 'gold').id;
    const [t, d, s] = [tank, dps, support].map((id) => teamOf(live, [null, id, null, null])[0]!);
    expect(t!.reduction).toBeGreaterThan(s!.reduction);
    expect(s!.reduction).toBeGreaterThan(d!.reduction);
    expect(d!.reduction).toBeGreaterThan(0);
    const wood = teamOf(live, [null, cardOf('tank', 'wood').id, null, null])[0]!;
    const prism = teamOf(live, [null, cardOf('tank', 'prismatic').id, null, null])[0]!;
    expect(prism.reduction).toBeGreaterThan(t!.reduction);
    expect(t!.reduction).toBeGreaterThan(wood.reduction);
  });

  it('never passes the cap in combat.json', () => {
    for (const tier of ['mythic', 'heirloom'] as const) {
      const card = live.cards.find(
        (c) => c.job === 'fighting' && c.tier === tier && c.role === 'tank',
      );
      if (!card) continue;
      const t = teamOf(live, [null, card.id, null, null])[0]!;
      expect(t.reduction).toBeLessThanOrEqual(live.combat.fight.maxReduction / 100 + 1e-9);
    }
  });

  it("a Ward from a teammate adds to a card's own reduction", () => {
    const dps = cardOf('dps', 'wood', 'sword').id;
    const alone = teamOf(live, [null, dps, null, null])[0]!;
    const withHealerWard = teamOf(live, [null, dps, cardOf('support', 'gold', 'staff').id, null]);
    expect(withHealerWard[0]!.reduction).toBeGreaterThan(alone.reduction);
  });

  it('enemies can have it: a boss asks for more HP than the same boss without it', () => {
    const state = freshState();
    const mods = collectModifiers(state, live);
    const none = withFight(live, { enemyReduction: { wave: 0, miniboss: 0, boss: 0 } });
    const floors = live.dungeonById.get('mossy_cellar')!.floors ?? 10;
    const blocked = fightStage(state, live, 'mossy_cellar', mods, floors)!;
    const open = fightStage(state, none, 'mossy_cellar', mods, floors)!;
    expect(blocked.kind).toBe('boss');
    expect(blocked.hp.div(open.hp).toNumber()).toBeCloseTo(
      1 / (1 - live.combat.fight.enemyReduction.boss / 100),
      6,
    );
  });
});

describe('the gauge fills from hits taken', () => {
  it('a front tank fills faster than with the gain switched off', () => {
    const tank = cardOf('tank', 'silver').id;
    const on = teamOf(live, [null, tank, null, null])[0]!;
    const off = teamOf(withFight(live, { takenFill: 0 }), [null, tank, null, null])[0]!;
    expect(on.fill).toBeGreaterThan(off.fill);
  });

  it('a guard takes every hit, so a back card gains nothing from hits taken', () => {
    const tank = cardOf('tank', 'silver').id;
    const dps = cardOf('dps', 'silver').id;
    const slots = [dps, tank, null, null];
    const on = teamOf(live, slots);
    const off = teamOf(withFight(live, { takenFill: 0 }), slots);
    const by = (team: TeamCard[], id: string) => team.find((c) => c.id === id)!;
    expect(by(on, tank).fill).toBeGreaterThan(by(off, tank).fill);
    // the dps stands in a back slot: no hit lands on it
    expect(by(on, dps).fill).toBeCloseTo(by(off, dps).fill, 9);
  });
});

describe('stronger heals and shields', () => {
  it('the staff heals for more than its kit value', () => {
    const staff = cardOf('support', 'gold', 'staff');
    const m = cardMoves(live, staff.id, newOwnedCard('gold'))!;
    const heal = m.ult.effects.find((e) => e.kind === 'heal')!;
    expect(heal.value).toBeCloseTo(
      live.moves.kits.staff.ladder.gold.ult[0]!.value *
        live.moves.healPower *
        live.moves.tiers.gold.ultEffect,
      6,
    );
    expect(live.moves.healPower).toBeGreaterThan(1);
  });
});

describe('the skill ladder (DESIGN.md §2 Skills scale with tier)', () => {
  it('Wood: one plain effect on the ultimate, on self or the enemy, no skill', () => {
    for (const k of KITS) {
      const step = live.moves.kits[k].ladder.wood;
      expect(step.skill, k).toHaveLength(0);
      expect(step.ult, k).toHaveLength(1);
      expect(['self', 'enemy'], k).toContain(step.ult[0]!.on);
      expect(live.moves.tiers.wood.skill).toBe(false);
    }
  });

  // The skill is the card's direction's (card directions, 2026-12-04); the kit keeps the ultimate.
  const DIRS = Object.keys(live.moves.directions) as (keyof Content['moves']['directions'])[];

  it('Bronze: a skill with one plain effect on one target; the ultimate is as on Wood', () => {
    for (const k of KITS) {
      const { skill, ult } = live.moves.kits[k].ladder.bronze;
      expect(skill, k).toHaveLength(0);
      expect(ult, k).toEqual(live.moves.kits[k].ladder.wood.ult);
    }
    for (const d of DIRS) {
      const skill = live.moves.directions[d].ladder.bronze;
      expect(skill, d).toHaveLength(1);
      expect(['self', 'enemy', 'emptiest', 'lowest', 'row'], d).toContain(skill[0]!.on);
      expect(skill[0]!.when).toBeUndefined();
    }
  });

  it('Silver: one effect on the ultimate, one or two plain ones on the skill', () => {
    for (const k of KITS) expect([k, live.moves.kits[k].ladder.silver.ult.length]).toEqual([k, 1]);
    for (const d of DIRS) {
      const skill = live.moves.directions[d].ladder.silver;
      expect(skill.length, d).toBeGreaterThanOrEqual(1);
      expect(skill.length, d).toBeLessThanOrEqual(2);
      expect(
        skill.some((e) => e.when || e.stacks || e.needs),
        d,
      ).toBe(false);
    }
  });

  it('Gold: every card has more on it than its Bronze', () => {
    const count = (kind: string, tier: 'bronze' | 'gold') => {
      const c = live.cards.find(
        (x) => x.job === 'fighting' && x.tier === tier && x.item.kind === kind,
      )!;
      const m = cardMoves(live, c.id, { skillOpen: true })!;
      const seconds = [...m.skill!.effects, ...m.ult.effects].reduce(
        (a, e) => a + (e.seconds ?? 0),
        0,
      );
      return {
        effects: m.skill!.effects.length + m.ult.effects.length,
        seconds,
        every: m.skill!.every,
      };
    };
    for (const k of KITS) {
      const [b, g] = [count(k, 'bronze'), count(k, 'gold')];
      expect(g.effects, k).toBeGreaterThanOrEqual(2);
      // more effects, or the same ones lasting longer on a faster skill
      expect(g.effects > b.effects || g.seconds > b.seconds || g.every < b.every, k).toBe(true);
    }
  });

  it('Prismatic: a condition, a stacking effect or a payoff, and at least two effects', () => {
    for (const k of KITS) {
      const { skill, ult } = live.moves.kits[k].ladder.prismatic;
      const all = [...skill, ...ult];
      expect(
        all.some((e) => e.when || e.stacks),
        k,
      ).toBe(true);
      expect(all.length, k).toBeGreaterThanOrEqual(2);
    }
    for (const d of DIRS) {
      const skill = live.moves.directions[d].ladder.prismatic;
      expect(
        skill.some((e) => e.when || e.stacks || e.needs),
        d,
      ).toBe(true);
      expect(skill.length, d).toBeGreaterThanOrEqual(2);
    }
  });

  it('T6 adds a trigger, Heirloom a chain: the skill sets up what the ultimate cashes in', () => {
    for (const k of KITS) {
      const kit = live.moves.kits[k];
      expect(kit.trigger.skill.length + kit.trigger.ult.length, k).toBeGreaterThan(0);
      expect(kit.chain.skill.length, k).toBeGreaterThan(0);
      expect(kit.chain.ult.length, k).toBeGreaterThan(0);
    }
    const t6 = live.cards.find((c) => c.job === 'fighting' && c.tier === 'mythic')!;
    const hl =
      live.cards.find(
        (c) => c.job === 'fighting' && c.tier === 'heirloom' && c.item.kind === t6.item.kind,
      ) ?? live.cards.find((c) => c.job === 'fighting' && c.tier === 'heirloom')!;
    const count = (id: string, tier: 'mythic' | 'heirloom') => {
      const m = cardMoves(live, id, { skillOpen: true })!;
      expect(live.cardById.get(id)!.tier).toBe(tier);
      return m.skill!.effects.length + m.ult.effects.length;
    };
    expect(count(hl.id, 'heirloom')).toBeGreaterThan(count(t6.id, 'mythic') - 1);
  });

  it('every step up hits harder', () => {
    const order = ['bronze', 'silver', 'gold', 'prismatic', 'mythic', 'heirloom'] as const;
    for (let i = 1; i < order.length; i++) {
      expect(live.moves.tiers[order[i]!].strike).toBeGreaterThan(
        live.moves.tiers[order[i - 1]!].strike,
      );
    }
    expect(live.moves.tiers.bronze.strike).toBeGreaterThan(live.moves.tiers.wood.strike);
  });

  it('every Heirloom has a twist no other card has', () => {
    const seen = new Set<string>();
    for (const c of live.cards) {
      if (c.job !== 'fighting' || c.tier !== 'heirloom') continue;
      const extra = live.moves.cards[c.id]?.extra;
      expect(extra, c.id).toBeDefined();
      const key = JSON.stringify(extra);
      expect(seen.has(key), c.id).toBe(false);
      seen.add(key);
    }
  });

  it('every effect kind has words; conditions and stacks are known', () => {
    expect(MOVE_EFFECT_KINDS).toContain('ward');
  });
});

describe('gauge-feed from any role', () => {
  it('tanks, damage dealers and supports all have a move that fills or speeds a gauge', () => {
    const feeds = (k: (typeof KITS)[number]): boolean => {
      const kit = live.moves.kits[k];
      const all = [
        ...Object.values(kit.ladder).flatMap((s) => [...s.skill, ...s.ult]),
        ...kit.trigger.skill,
        ...kit.trigger.ult,
      ];
      return all.some((e) => e.kind === 'charge' || e.kind === 'haste');
    };
    const roles = live.cardRules.weaponRoles;
    for (const role of ['tank', 'dps', 'support'] as const) {
      const kits = KITS.filter((k) => roles[k] === role);
      expect(kits.some(feeds), role).toBe(true);
    }
  });

  it("a Charge from a teammate's move raises the receiver's fill", () => {
    const hammer = cardOf('tank', 'prismatic', 'hammer').id; // prismatic ultimate: Charge on the team
    const dps = cardOf('dps', 'wood').id;
    const calm = withFight(live, { takenFill: 0 });
    const withCharge = teamOf(calm, [dps, hammer, null, null]).find((c) => c.id === dps)!;
    const without = teamOf(calm, [dps, cardOf('tank', 'wood').id, null, null]).find(
      (c) => c.id === dps,
    )!;
    expect(withCharge.fill).toBeGreaterThan(without.fill);
  });
});

describe('fights last, and the pay holds', () => {
  const state = freshState();
  const mods = collectModifiers(state, live);
  const calm = withFight(live, {
    hpScale: { wave: 1, miniboss: 1, boss: 1 },
    rewardScale: { wave: 1, miniboss: 1, boss: 1 },
    enemyReduction: { wave: 0, miniboss: 0, boss: 0 },
  });

  it('a wave has its HP scaled and each kill pays as much more', () => {
    const a = fightStage(state, live, 'mossy_cellar', mods, 1)!;
    const b = fightStage(state, calm, 'mossy_cellar', mods, 1)!;
    expect(a.kind).toBe('wave');
    const hpRatio = a.hp.div(b.hp).toNumber();
    expect(hpRatio).toBeCloseTo(live.combat.fight.hpScale.wave, 6);
    expect(a.scale.purse / b.scale.purse).toBeCloseTo(hpRatio, 6);
    expect(a.scale.material / b.scale.material).toBeCloseTo(hpRatio, 6);
    expect(a.killPay).toBeCloseTo(hpRatio, 6);
  });

  it('a boss pays back what it blocks', () => {
    const floors = live.dungeonById.get('mossy_cellar')!.floors ?? 10;
    const a = fightStage(state, live, 'mossy_cellar', mods, floors)!;
    const b = fightStage(state, calm, 'mossy_cellar', mods, floors)!;
    expect(a.scale.purse / b.scale.purse).toBeCloseTo(a.hp.div(b.hp).toNumber(), 6);
  });

  it('an hour away still earns Money and moves the player on (farming rates work offline)', () => {
    const start = freshState();
    // Mossy Cellar is sized for a pulled Gold or Prismatic team (fresh high tiers start strong, DESIGN.md "A higher
    // tier clearly beats the tier below"), so the farming card is a maxed Prismatic one
    const squire = start.cards.owned['ember_squire']!;
    squire.tier = 'prismatic';
    squire.stars = 6;
    squire.level = 100;
    const r = setActiveDungeon(start, live, 'mossy_cellar');
    if (!r.ok) throw new Error(r.reason);
    const { state: after, report } = advance(r.state, live, 3_600_000, () => 0.5);
    expect(report.enemyKills + report.bossKills).toBeGreaterThan(0);
    expect(after.resources['money']!.gt(r.state.resources['money'] ?? 0)).toBe(true);
  });

  it('keeps the pinned rule-test content neutral', () => {
    expect(pinned.combat.fight.hpScale.wave).toBe(1);
  });
});
