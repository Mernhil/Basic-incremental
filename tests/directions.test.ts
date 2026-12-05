import { describe, expect, it } from 'vitest';
import { DIRECTIONS, loadContent, type Content, type PassiveEffect } from '../src/data';
import {
  applyMoves,
  buildTeam,
  cardMoves,
  cardTags,
  collectModifiers,
  Decimal,
  loadoutSynergy,
  newOwnedCard,
  setActiveDungeon,
  teamBonusModifiers,
  teamBonusesFor,
  teamCombos,
  type CardMoves,
  type MoveFighter,
  type Modifier,
} from '../src/game';
import { freshState } from './helpers';

/**
 * Card directions (DESIGN.md Every card has a direction): the weapon type gives the basic attack and
 * the ultimate, the direction gives the skill and one passive line. These use the shipped data.
 */
const live: Content = loadContent({ uiLooksVaulted: false });

const BASE_TIERS = ['wood', 'bronze', 'silver', 'gold', 'prismatic'] as const;
const baseCards = live.cards.filter(
  (c) => c.job === 'fighting' && (BASE_TIERS as readonly string[]).includes(c.tier),
);
const cardOf = (kind: string, tier: string) => {
  const c = baseCards.find((x) => x.item.kind === kind && x.tier === tier);
  if (!c || c.job !== 'fighting') throw new Error(`no ${tier} ${kind}`);
  return c;
};
const open = (tier: (typeof BASE_TIERS)[number]) => ({ ...newOwnedCard(tier), skillOpen: true });

describe('directions in the data', () => {
  it('there are eight, each with a skill ladder and a passive', () => {
    expect([...DIRECTIONS].sort()).toEqual(
      [
        'battery',
        'buffer',
        'burst',
        'controller',
        'debuffer',
        'healer',
        'shielder',
        'sustain',
      ].sort(),
    );
    for (const d of DIRECTIONS) {
      const dir = live.moves.directions[d];
      expect(dir.passive.length, d).toBeGreaterThan(0);
      for (const tier of ['bronze', 'silver', 'gold', 'prismatic'] as const)
        expect(dir.ladder[tier].length, `${d} ${tier}`).toBeGreaterThan(0);
    }
  });

  it('each of the 45 base fighting cards has a main direction, unique inside its weapon type', () => {
    expect(baseCards).toHaveLength(45);
    const seen = new Set<string>();
    for (const c of baseCards) {
      if (c.job !== 'fighting') continue;
      expect(c.direction, c.id).toBeDefined();
      const key = `${String(c.item.kind)}:${c.direction}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      if (c.trait) expect(c.trait, c.id).not.toBe(c.direction);
    }
  });

  it('staffs and swords follow the decided table', () => {
    const row = (kind: string) => BASE_TIERS.map((t) => cardOf(kind, t).direction);
    expect(row('staff')).toEqual(['healer', 'sustain', 'shielder', 'buffer', 'battery']);
    expect(row('sword')).toEqual(['burst', 'buffer', 'debuffer', 'battery', 'controller']);
  });

  it('some cards mix in a second trait', () => {
    expect(baseCards.some((c) => c.job === 'fighting' && c.trait)).toBe(true);
  });
});

describe('a card is its weapon plus its direction', () => {
  it('the weapon keeps the ultimate, the direction gives the skill', () => {
    const staff = cardOf('staff', 'gold');
    const m = cardMoves(live, staff.id, open('gold'))!;
    expect(m.ult.name).toBe(live.moves.kits.staff.ult.name);
    expect(m.ult.effects.some((e) => e.kind === 'heal' && e.on === 'team')).toBe(true);
    expect(m.skill!.name).toBe(live.moves.directions.buffer.skill.name);
    expect(m.direction).toBe('buffer');
  });

  it('the Gold Staff is the example: Rally on the team every 10 s, gauge on crit under Rally', () => {
    const m = cardMoves(live, cardOf('staff', 'gold').id, open('gold'))!;
    expect(m.skill!.every).toBeCloseTo(10, 6);
    expect(m.skill!.effects).toEqual([{ kind: 'rally', on: 'team', value: 0.1, seconds: 7.5 }]);
    const heal = m.ult.effects.find((e) => e.kind === 'heal')!;
    expect(heal.value).toBeCloseTo(0.48, 6);
    const ward = m.ult.effects.find((e) => e.kind === 'ward')!;
    expect([ward.value, ward.seconds]).toEqual([0.08, 7.5]);
    expect(m.passives).toHaveLength(1);
    const p = m.passives[0]!;
    expect(p.direction).toBe('buffer');
    expect(p.trait).toBe(false);
    expect(p.effects).toHaveLength(1);
    expect(p.effects[0]).toMatchObject({
      kind: 'charge',
      on: 'team',
      per: 'crit',
      needs: 'rally',
    });
    expect(p.effects[0]!.value).toBeCloseTo(1, 6);
  });

  it('two staffs of different tiers play differently', () => {
    const silver = cardMoves(live, cardOf('staff', 'silver').id, open('silver'))!;
    const gold = cardMoves(live, cardOf('staff', 'gold').id, open('gold'))!;
    expect(silver.skill!.name).not.toBe(gold.skill!.name);
    expect(silver.skill!.effects.map((e) => e.kind)).not.toEqual(
      gold.skill!.effects.map((e) => e.kind),
    );
    expect(silver.ult.name).toBe(gold.ult.name);
  });

  it('a Wood card has no skill slot but carries its passive, weaker than a higher tier', () => {
    const wood = cardMoves(live, cardOf('staff', 'wood').id, newOwnedCard('wood'))!;
    expect(wood.skill).toBeNull();
    expect(wood.passives[0]!.direction).toBe('healer');
    const lance = cardMoves(live, cardOf('lance', 'bronze').id, newOwnedCard('bronze'))!;
    expect(lance.passives[0]!.direction).toBe('healer');
    expect(lance.passives[0]!.effects[0]!.value).toBeGreaterThan(
      wood.passives[0]!.effects[0]!.value,
    );
  });

  it("a second trait adds that direction's passive at the trait share", () => {
    const card = baseCards.find((c) => c.job === 'fighting' && c.trait)!;
    if (card.job !== 'fighting') throw new Error('not a fighting card');
    const m = cardMoves(live, card.id, newOwnedCard(card.tier))!;
    expect(m.passives.map((p) => [p.direction, p.trait])).toEqual([
      [card.direction, false],
      [card.trait, true],
    ]);
    const tier = card.tier as (typeof BASE_TIERS)[number];
    const full = live.moves.directions[card.trait!].passive[0]!;
    const heal = ['heal', 'regen', 'shield', 'drain'].includes(full.kind)
      ? live.moves.healPower
      : 1;
    expect(m.passives[1]!.effects[0]!.value).toBeCloseTo(
      full.value * live.moves.tiers[tier].passive * live.moves.traitShare * heal,
      6,
    );
  });

  it('an Heirloom has no direction yet and keeps its kit', () => {
    const t6 = live.cards.find((c) => c.job === 'fighting' && c.tier === 'heirloom')!;
    const m = cardMoves(live, t6.id, { skillOpen: true })!;
    expect(m.direction).toBeNull();
    expect(m.passives).toEqual([]);
    expect(m.skill!.effects.length).toBeGreaterThan(0);
  });
});

// ---- passive rules ------------------------------------------------------------------------------

const moves = (over: Partial<CardMoves> = {}): CardMoves => ({
  kind: 'sword',
  element: null,
  direction: null,
  skill: null,
  ult: { name: 'Test', strike: 1, effects: [] },
  passives: [],
  ...over,
});
const passive = (...effects: PassiveEffect[]): CardMoves['passives'] => [
  { direction: 'buffer', trait: false, effects },
];
const fighter = (m: CardMoves | null, over: Partial<MoveFighter> = {}): MoveFighter => ({
  row: 'front',
  interval: 1,
  fill: 1,
  size: 10,
  hit: new Decimal(100),
  signature: new Decimal(1000),
  maxHealth: new Decimal(1000),
  critChance: 0,
  critDamage: new Decimal(2),
  element: null,
  resisted: 0,
  moves: m,
  ...over,
});
const rallySkill: CardMoves['skill'] = {
  name: 'Rally',
  every: 10,
  strike: 1,
  effects: [{ kind: 'rally', on: 'team', value: 0.1, seconds: 5 }],
  open: true,
};

describe('passive: gauge on a crit, under a setup', () => {
  const onCrit: PassiveEffect = {
    kind: 'charge',
    on: 'team',
    value: 1,
    per: 'crit',
    needs: 'rally',
  };

  it('fills nothing while no Rally is up', () => {
    const out = applyMoves([
      fighter(moves({ passives: passive(onCrit) })),
      fighter(moves(), { critChance: 0.5 }),
    ]);
    expect(out[1]!.fill).toBeCloseTo(1, 9);
  });

  it('an ally under Rally gains gauge by its crit chance and the Rally uptime', () => {
    const buffer = moves({ skill: rallySkill, passives: passive(onCrit) });
    const out = applyMoves([
      fighter(buffer),
      fighter(moves(), { critChance: 0.5 }),
      fighter(moves(), { critChance: 0 }),
    ]);
    // Rally is up 5 s of every 10: half the hits; half of those crit; 1 gauge each.
    expect(out[1]!.fill).toBeCloseTo(1 + 1 * 0.5 * 0.5, 9);
    expect(out[2]!.fill).toBeCloseTo(1, 9);
  });

  it('fires with the skill closed only if another card keeps the Rally up', () => {
    const closed = moves({ skill: { ...rallySkill, open: false }, passives: passive(onCrit) });
    const alone = applyMoves([fighter(closed, { critChance: 1 })]);
    expect(alone[0]!.fill).toBeCloseTo(1, 9);
    const helped = applyMoves([
      fighter(closed, { critChance: 1 }),
      fighter(moves({ skill: rallySkill })),
    ]);
    expect(helped[0]!.fill).toBeGreaterThan(1);
  });
});

describe('passive: rides the ultimate', () => {
  it('a heal lands with every ultimate', () => {
    const p: PassiveEffect = { kind: 'heal', on: 'lowest', value: 0.06, per: 'ult' };
    const out = applyMoves([fighter(moves({ passives: passive(p) }))]);
    expect(out[0]!.heals).toEqual([{ on: 'lowest', share: 0.06 }]);
  });

  it("an execute multiplies the weapon's own ultimate", () => {
    const p: PassiveEffect = { kind: 'execute', on: 'enemy', value: 0.5, below: 0.3, per: 'ult' };
    const plain = applyMoves([fighter(moves())])[0]!;
    const burst = applyMoves([fighter(moves({ passives: passive(p) }))])[0]!;
    expect(burst.signature.div(plain.signature).toNumber()).toBeCloseTo(1.15, 9);
    const scythe = moves({
      ult: {
        name: 'Reap',
        strike: 1,
        effects: [{ kind: 'execute', on: 'enemy', value: 1, below: 0.3 }],
      },
      passives: passive(p),
    });
    const both = applyMoves([fighter(scythe)])[0]!;
    expect(both.signature.div(plain.signature).toNumber()).toBeCloseTo(1.3 * 1.15, 9);
  });

  it('a charge on the team fills every gauge once per ultimate', () => {
    const p: PassiveEffect = { kind: 'charge', on: 'team', value: 2, per: 'ult' };
    const out = applyMoves([fighter(moves({ passives: passive(p) })), fighter(moves())]);
    // one ultimate every 10 s gives 2 gauge: 0.2 a second, 0.2 a hit at one hit a second
    expect(out[1]!.fill).toBeCloseTo(1.2, 9);
  });
});

describe('passive: always on', () => {
  it('a Ward on its row counts the whole fight and adds to a Ward from a move', () => {
    const p: PassiveEffect = { kind: 'ward', on: 'row', value: 0.04, per: 'always' };
    const out = applyMoves([
      fighter(moves({ passives: passive(p) })),
      fighter(moves()),
      fighter(moves(), { row: 'back' }),
    ]);
    expect(out[0]!.ward).toBeCloseTo(0.04, 9);
    expect(out[1]!.ward).toBeCloseTo(0.04, 9);
    expect(out[2]!.ward).toBe(0);
    const warded = moves({
      skill: {
        name: 'S',
        every: 10,
        strike: 1,
        effects: [{ kind: 'ward', on: 'self', value: 0.1, seconds: 5 }],
        open: true,
      },
      passives: passive(p),
    });
    expect(applyMoves([fighter(warded)])[0]!.ward).toBeCloseTo(1 - 0.95 * 0.96, 9);
  });

  it('a Weaken makes the enemy hit weaker the whole fight, on top of a Stagger', () => {
    const p: PassiveEffect = { kind: 'weaken', on: 'enemy', value: 0.04, per: 'always' };
    expect(applyMoves([fighter(moves({ passives: passive(p) }))])[0]!.weaken).toBeCloseTo(0.04, 9);
  });

  it('a Regen on itself heals with the clock', () => {
    const p: PassiveEffect = { kind: 'regen', on: 'self', value: 0.005, per: 'always' };
    const out = applyMoves([fighter(moves({ passives: passive(p) }))]);
    // 0.5% a second, paid with each ultimate (one every 10 s)
    expect(out[0]!.heals).toEqual([{ on: 'self', share: 0.05 }]);
  });

  it('more damage to an enemy under a debuff counts only while one is up', () => {
    const p: PassiveEffect = {
      kind: 'rally',
      on: 'self',
      value: 0.08,
      per: 'always',
      when: 'debuffed',
    };
    const card = moves({ passives: passive(p) });
    expect(applyMoves([fighter(card)])[0]!.hit.toNumber()).toBeCloseTo(100, 6);
    const debuffer = moves({
      skill: {
        name: 'S',
        every: 10,
        strike: 0,
        effects: [{ kind: 'expose', on: 'enemy', value: 0, seconds: 5 }],
        open: true,
      },
    });
    const out = applyMoves([fighter(card), fighter(debuffer)]);
    expect(out[0]!.hit.toNumber()).toBeCloseTo(100 * (1 + 0.08 * 0.5), 6);
  });

  it('a passive sets up no combo and does not count as a debuff', () => {
    const p: PassiveEffect = { kind: 'weaken', on: 'enemy', value: 0.04, per: 'always' };
    const waits = moves({
      ult: {
        name: 'U',
        strike: 1,
        effects: [{ kind: 'rally', on: 'self', value: 0.5, seconds: 0, when: 'debuffed' }],
      },
    });
    const out = applyMoves([fighter(waits), fighter(moves({ passives: passive(p) }))]);
    expect(out[0]!.hit.toNumber()).toBeCloseTo(100, 6);
    expect(cardTags(live, moves({ passives: passive(p) }))).toEqual({ setsUp: [], paysOff: [] });
  });
});

describe('payoffs belong to directions', () => {
  it('no kit carries a payoff below T6; an Heirloom keeps its kit\x27s until it has a direction', () => {
    for (const [k, kit] of Object.entries(live.moves.kits)) {
      for (const step of [...Object.values(kit.ladder), kit.chain])
        for (const e of [...step.skill, ...step.ult]) expect(e.needs, k).toBeUndefined();
      expect(
        kit.trigger.skill.some((e) => e.needs),
        k,
      ).toBe(false);
    }
    const prism = cardMoves(live, cardOf('sword', 'prismatic').id, open('prismatic'))!;
    expect(prism.ult.effects.some((e) => e.needs)).toBe(false);
    const t6 = live.cards.find(
      (c) => c.job === 'fighting' && c.tier === 'heirloom' && c.item.kind === 'sword',
    )!;
    const m = cardMoves(live, t6.id, { skillOpen: true })!;
    expect(m.ult.effects.some((e) => e.needs === 'mark')).toBe(true);
  });

  it('Burst pays off Mark and Wound, Healer pays off Shield, Buffer pays off Ward', () => {
    const needs = (d: (typeof DIRECTIONS)[number]) =>
      Object.values(live.moves.directions[d].ladder)
        .flat()
        .flatMap((e) => (e.needs ? [e.needs] : []));
    expect(needs('burst')).toEqual(expect.arrayContaining(['mark', 'wound']));
    expect(needs('healer')).toContain('shield');
    expect(needs('buffer')).toContain('ward');
    const setups = new Set(live.moves.combos.map((c) => c.setup));
    for (const d of DIRECTIONS) for (const n of needs(d)) expect(setups.has(n), n).toBe(true);
  });

  it('cards of different weapon types pay off the same combo', () => {
    const payers = (setup: string) =>
      baseCards.filter((c) => {
        const tier = c.tier as (typeof BASE_TIERS)[number];
        const m = cardMoves(live, c.id, open(tier));
        return cardTags(live, m).paysOff.includes(setup as never);
      });
    for (const setup of ['wound', 'shield']) {
      const kinds = new Set(payers(setup).map((c) => String(c.item.kind)));
      expect(kinds.size, setup).toBeGreaterThanOrEqual(2);
    }
  });

  it('a Shielder and a Healer make the Shield combo', () => {
    const shielder = baseCards.find(
      (c) => c.job === 'fighting' && c.direction === 'shielder' && c.tier === 'gold',
    )!;
    const healer = baseCards.find(
      (c) => c.job === 'fighting' && c.direction === 'healer' && c.tier === 'gold',
    )!;
    const team = [shielder, healer].map((c) => cardMoves(live, c.id, open('gold')));
    expect(teamCombos(live, team).find((c) => c.setup === 'shield')?.state).toBe('active');
  });
});

describe('the direction team bonus', () => {
  const card = (direction: (typeof DIRECTIONS)[number] | null, kind = 'sword') => ({
    element: null,
    kind,
    direction,
  });

  it('two, three or four cards of one direction reach its steps', () => {
    const rule = live.moves.teamBonuses.direction.shielder;
    const two = teamBonusesFor(live, [card('shielder'), card('shielder', 'bow'), card('burst')]);
    const s = two.find((b) => b.id === 'direction:shielder')!;
    expect([s.count, s.step, s.value, s.active]).toEqual([2, 2, rule.steps.two, true]);
    expect(two.find((b) => b.id === 'direction:burst')?.active).toBe(false);
    const four = teamBonusesFor(
      live,
      [1, 2, 3, 4].map(() => card('shielder')),
    );
    expect(four.find((b) => b.id === 'direction:shielder')!.value).toBe(rule.steps.four);
  });

  it('a card with no direction counts for none', () => {
    const list = teamBonusesFor(live, [card(null), card(null)]);
    expect(list.some((b) => b.id.startsWith('direction:'))).toBe(false);
  });

  it('is small: no step beats the same step of an element bonus on the same stat', () => {
    for (const d of DIRECTIONS) {
      const rule = live.moves.teamBonuses.direction[d];
      expect(rule.steps.two, d).toBeLessThan(rule.steps.three);
      expect(rule.steps.three, d).toBeLessThan(rule.steps.four);
      for (const el of Object.values(live.moves.teamBonuses.element))
        if (el.stat === rule.stat && el.kind === rule.kind)
          expect(rule.steps.four, d).toBeLessThan(el.steps.four);
    }
  });

  it('reaches the fight through the modifier pipeline', () => {
    const state = freshState();
    const ids = baseCards
      .filter((c) => c.job === 'fighting' && c.direction === 'shielder')
      .slice(0, 2)
      .map((c) => c.id);
    for (const id of ids) state.cards.owned[id] = newOwnedCard(live.cardById.get(id)!.tier);
    state.cards.loadouts.fighting = { slots: [ids[0]!, ids[1]!, null, null] };
    const mods = teamBonusModifiers(state, live);
    const m = mods.find((x) => x.source.id === 'team:direction:shielder')!;
    expect(m.stat).toBe(live.moves.teamBonuses.direction.shielder.stat);
    expect(m.value.toNumber()).toBe(live.moves.teamBonuses.direction.shielder.steps.two);
    expect(collectModifiers(state, live)).toEqual(expect.arrayContaining([m]));
    expect(
      loadoutSynergy(state, live).bonuses.find((b) => b.id === 'direction:shielder')?.active,
    ).toBe(true);
  });
});

describe('the stats the direction bonuses use', () => {
  const mod = (
    stat: Modifier['stat'],
    value: number,
    kind: 'percent' | 'flat' = 'percent',
  ): Modifier => ({
    stat,
    kind,
    value: new Decimal(value),
    scope: { job: 'fighting' },
    source: { kind: 'bond', id: 'test' },
  });

  it('move.shieldPower makes Shields and Wards bigger, and nothing else', () => {
    const lance = cardOf('lance', 'gold'); // a Shielder: Shield and Ward on the skill
    const plain = cardMoves(live, lance.id, open('gold'))!;
    const more = cardMoves(live, lance.id, open('gold'), [mod('move.shieldPower', 10)])!;
    const pick = (m: CardMoves, kind: string) => m.skill!.effects.find((e) => e.kind === kind)!;
    expect(pick(more, 'shield').value).toBeCloseTo(pick(plain, 'shield').value * 1.1, 9);
    expect(pick(more, 'ward').value).toBeCloseTo(pick(plain, 'ward').value * 1.1, 9);
    const staff = cardOf('staff', 'gold');
    const heal = (m: CardMoves) => m.ult.effects.find((e) => e.kind === 'heal')!.value;
    expect(heal(cardMoves(live, staff.id, open('gold'), [mod('move.shieldPower', 10)])!)).toBe(
      heal(cardMoves(live, staff.id, open('gold'))!),
    );
  });

  it('combat.finisher adds damage for the share of the fight the enemy is under half health', () => {
    const r = setActiveDungeon(freshState(), live, 'mossy_cellar');
    if (!r.ok) throw new Error(r.reason);
    const state = r.state;
    const id = cardOf('sword', 'wood').id;
    state.cards.owned[id] = newOwnedCard('wood');
    state.cards.loadouts.fighting = { slots: [null, id, null, null] };
    const base = collectModifiers(state, live);
    const plain = buildTeam(state, live, base, 'mossy_cellar', false)[0]!;
    const more = buildTeam(
      state,
      live,
      [...base, mod('combat.finisher', 8, 'flat')],
      'mossy_cellar',
      false,
    )[0]!;
    expect(more.hit.div(plain.hit).toNumber()).toBeCloseTo(
      1 + 0.08 * live.moves.conditions.belowHalf,
      9,
    );
  });
});
