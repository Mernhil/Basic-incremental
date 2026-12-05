import { describe, expect, it } from 'vitest';
import {
  bundledRawContent,
  ContentValidationError,
  DIRECTIONS,
  loadContent,
  validateContent,
  type Card,
  type Content,
  type RawContent,
} from '../src/data';
import {
  cardFaction,
  cardMoves,
  collectModifiers,
  Decimal,
  loadoutSynergy,
  newOwnedCard,
  teamBonusModifiers,
  teamBonusesFor,
  type Modifier,
} from '../src/game';
import { cardFaceFor } from '../src/renderer/src/pages/cardFaceModel';
import { createCardsModel } from '../src/renderer/src/pages/cardsAdapter';
import { movesView } from '../src/renderer/src/pages/movesModel';
import { synergyView } from '../src/renderer/src/pages/synergyModel';
import { freshState } from './helpers';

/**
 * T6 cards belong to factions (DESIGN.md T6 cards belong to factions): a T6 card is its weapon, its
 * direction, its element and its faction (its batch). These use the shipped data.
 */
const live: Content = loadContent({ uiLooksVaulted: false });

type Fighter = Extract<Card, { job: 'fighting' }>;
const fighting = live.cards.filter((c): c is Fighter => c.job === 'fighting');
const t6 = fighting.filter((c) => c.tier === 'mythic');
const heirlooms = fighting.filter((c) => c.tier === 'heirloom');
const byId = (id: string): Fighter => {
  const c = fighting.find((x) => x.id === id);
  if (!c) throw new Error(`no card ${id}`);
  return c;
};
const open = { skillOpen: true };

function stateWith(...ids: string[]) {
  const state = freshState();
  for (const id of ids)
    state.cards.owned[id] = { ...newOwnedCard(live.cardById.get(id)!.tier), skillOpen: true };
  state.cards.loadouts.fighting = {
    slots: [ids[0] ?? null, ids[1] ?? null, ids[2] ?? null, ids[3] ?? null],
  };
  return state;
}

describe('factions in the data', () => {
  it('there is one faction per batch, each with a theme of three directions', () => {
    expect(Object.keys(live.moves.factions).sort()).toEqual(live.batches.map((b) => b.id).sort());
    for (const [id, f] of Object.entries(live.moves.factions)) {
      expect(f.theme.length, id).toBeGreaterThan(0);
      expect(new Set(f.directions).size, id).toBe(3);
      expect(live.moves.teamBonuses.faction[id], id).toBeDefined();
    }
  });

  it('the proposed themes: Dragon tempo and attack, Leviathan attrition, Wildwood protection and control', () => {
    const dirs = (id: string) => [...live.moves.factions[id]!.directions].sort();
    expect(dirs('dragon')).toEqual(['battery', 'buffer', 'burst']);
    expect(dirs('leviathan')).toEqual(['debuffer', 'healer', 'sustain']);
    expect(dirs('wildwood')).toEqual(['controller', 'healer', 'shielder']);
  });

  it('each of the 95 fighting T6 cards has the faction of its batch; a card with no batch is Dragon', () => {
    expect(t6).toHaveLength(95);
    const count: Record<string, number> = {};
    for (const c of t6) {
      const f = cardFaction(live, c.id);
      expect(f, c.id).toBe(c.batch ?? 'dragon');
      count[f!] = (count[f!] ?? 0) + 1;
    }
    expect(count).toEqual({ dragon: 59, leviathan: 18, wildwood: 18 });
  });

  it('only T6 fighting cards have a faction', () => {
    for (const c of heirlooms) expect(cardFaction(live, c.id), c.id).toBeNull();
    for (const c of live.cards.filter((x) => x.tier !== 'mythic' || x.job !== 'fighting'))
      expect(cardFaction(live, c.id), c.id).toBeNull();
    expect(cardFaction(live, 'nope')).toBeNull();
  });
});

describe('a faction theme shows in the directions of its cards', () => {
  it('every T6 card has a main direction and a second trait, one of them from its theme', () => {
    for (const c of t6) {
      expect(c.direction, c.id).toBeDefined();
      expect(c.trait, c.id).toBeDefined();
      expect(c.trait, c.id).not.toBe(c.direction);
      const theme = live.moves.factions[cardFaction(live, c.id)!]!.directions;
      expect(theme.includes(c.direction!) || theme.includes(c.trait!), c.id).toBe(true);
    }
  });

  it('the hero side leans to its allies, the villain side to the enemy', () => {
    const { mythic, void: villain } = live.moves.sides;
    for (const d of ['healer', 'shielder', 'buffer', 'battery'] as const) {
      expect(mythic).toContain(d);
      expect(villain).not.toContain(d);
    }
    for (const d of ['debuffer', 'controller', 'burst'] as const) {
      expect(villain).toContain(d);
      expect(mythic).not.toContain(d);
    }
    for (const c of t6) expect(live.moves.sides[c.side!], c.id).toContain(c.direction);
  });

  it('the Leviathan staffs are the example: hero Healer with Debuffer, villain Debuffer with Healer', () => {
    expect([byId('tide_oracle').direction, byId('tide_oracle').trait]).toEqual([
      'healer',
      'debuffer',
    ]);
    expect([byId('murk_warlock').direction, byId('murk_warlock').trait]).toEqual([
      'debuffer',
      'healer',
    ]);
  });

  it('no two T6 cards of a weapon type share a direction and trait: the twins differ', () => {
    const seen = new Map<string, string>();
    for (const c of t6) {
      const key = `${String(c.item.kind)}:${c.direction}:${c.trait}`;
      expect(seen.get(key), `${c.id} and ${seen.get(key)}`).toBeUndefined();
      seen.set(key, c.id);
    }
  });

  it('every direction is on some T6 card; a staff is never Burst (its ultimate does not strike)', () => {
    for (const d of DIRECTIONS)
      expect(
        t6.some((c) => c.direction === d || c.trait === d),
        d,
      ).toBe(true);
    for (const c of t6.filter((x) => x.item.kind === 'staff')) {
      expect(c.direction, c.id).not.toBe('burst');
      expect(c.trait, c.id).not.toBe('burst');
    }
  });

  it('the data check refuses a T6 card without a direction, against its side or off its theme', () => {
    const issuesWith = (change: Record<string, unknown>): string => {
      const raw = bundledRawContent();
      const cards = (raw.cards as Record<string, unknown>[]).map((c) => {
        if (c['id'] !== 'tide_oracle') return c;
        const next: Record<string, unknown> = { ...c, ...change };
        for (const k of Object.keys(change)) if (change[k] === undefined) delete next[k];
        return next;
      });
      try {
        validateContent({ ...raw, cards } as RawContent);
        return '';
      } catch (error) {
        if (error instanceof ContentValidationError) return error.issues.join(' | ');
        throw error;
      }
    };
    expect(issuesWith({})).toBe('');
    expect(issuesWith({ direction: undefined, trait: undefined })).toContain('tide_oracle');
    expect(issuesWith({ trait: undefined })).toContain('tide_oracle');
    // a hero card does not lead with an enemy-side direction
    expect(issuesWith({ direction: 'burst', trait: 'healer' })).toContain('tide_oracle');
    // neither part from the Leviathan theme
    expect(issuesWith({ direction: 'buffer', trait: 'battery' })).toContain('tide_oracle');
    // the same direction and trait as the Wildwood hero staff
    expect(issuesWith({ direction: 'healer', trait: 'shielder' })).toContain(
      'another T6 staff is healer + shielder',
    );
  });
});

describe('a T6 card is weapon + direction + element + faction', () => {
  it('the direction gives the skill and the passive, at the T6 passive size', () => {
    const m = cardMoves(live, 'tide_oracle', open)!;
    expect(m.direction).toBe('healer');
    expect(m.skill!.every).toBeCloseTo(
      live.moves.directions.healer.skill.every *
        live.moves.tiers.mythic.every *
        live.moves.leans[live.moves.cards['tide_oracle']!.lean!].every,
      6,
    );
    // Healer's Prismatic step: Regen on the team, a heal on the lowest, the Shield payoff
    expect(m.skill!.effects.map((e) => e.kind)).toEqual(expect.arrayContaining(['regen', 'heal']));
    expect(m.skill!.effects.some((e) => e.needs === 'shield')).toBe(true);
    expect(m.passives.map((p) => [p.direction, p.trait])).toEqual([
      ['healer', false],
      ['debuffer', true],
    ]);
    const rule = live.moves.directions.healer.passive[0]!;
    expect(m.passives[0]!.effects[0]!.value).toBeCloseTo(
      rule.value * live.moves.tiers.mythic.passive * live.moves.healPower,
      6,
    );
  });

  it('the weapon keeps the ultimate and the card keeps its named moves', () => {
    const m = cardMoves(live, 'tide_oracle', open)!;
    expect(m.ult.name).toBe(live.moves.cards['tide_oracle']!.ult);
    expect(m.skill!.name).toBe(live.moves.cards['tide_oracle']!.skill);
    expect(m.ult.strike).toBe(0);
    expect(m.ult.effects.some((e) => e.kind === 'heal' && e.on === 'team')).toBe(true);
  });

  it('the elements stay exactly as they are: the Mark, the side layer and the skill layer', () => {
    for (const c of t6) {
      const m = cardMoves(live, c.id, open)!;
      expect(m.element, c.id).toBe(c.element);
      const el = live.moves.elements[c.element!];
      const ult = m.ult.effects.map((e) => e.kind);
      expect(ult, c.id).toContain('mark');
      for (const e of c.side === 'void' ? el.void : el.mythic) expect(ult, c.id).toContain(e.kind);
      for (const e of el.skill)
        expect(
          m.skill!.effects.map((x) => x.kind),
          c.id,
        ).toContain(e.kind);
    }
    const el = live.moves.teamBonuses.element;
    expect(Object.keys(el).sort()).toEqual(['dark', 'earth', 'fire', 'light', 'water']);
  });

  it('the T6 trigger line is gone: the passive takes its place', () => {
    for (const c of t6) {
      const m = cardMoves(live, c.id, open)!;
      expect(m.passives.length, c.id).toBe(2);
      const dir = live.moves.directions[c.direction!];
      // a payoff on the ultimate could only come from the trigger
      expect(
        m.ult.effects.some((e) => e.needs),
        c.id,
      ).toBe(false);
      // the skill carries the direction's step and the element layer, nothing of the trigger's
      const allowed = new Set([
        ...dir.ladder.prismatic.map((e) => `${e.kind}:${e.on}`),
        ...live.moves.elements[c.element!].skill.map((e) => `${e.kind}:${e.on}`),
      ]);
      for (const e of m.skill!.effects) expect(allowed.has(`${e.kind}:${e.on}`), c.id).toBe(true);
    }
  });

  it('an Heirloom has no direction or faction yet and keeps its kit, trigger and chain', () => {
    for (const c of heirlooms) {
      expect(c.direction, c.id).toBeUndefined();
      const m = cardMoves(live, c.id, open)!;
      expect(m.passives, c.id).toEqual([]);
    }
    const sword = heirlooms.find((c) => c.item.kind === 'sword')!;
    const m = cardMoves(live, sword.id, open)!;
    expect(m.ult.effects.some((e) => e.needs === 'mark')).toBe(true);
  });

  it('two twins of before (same weapon, element and side) now have different skills', () => {
    const a = cardMoves(live, 'shadow_reaver', open)!;
    const b = cardMoves(live, 'moon_reaver', open)!;
    const sig = (m: typeof a) => [m.direction, m.passives.map((p) => p.direction).join('+')];
    expect(sig(a)).not.toEqual(sig(b));
  });
});

describe('the faction team bonus', () => {
  const card = (faction: string | null, kind = 'sword') => ({
    element: null,
    kind,
    direction: null,
    faction,
  });

  it('two, three or four cards of one faction reach its steps', () => {
    const rule = live.moves.teamBonuses.faction['dragon']!;
    const two = teamBonusesFor(live, [card('dragon'), card('dragon', 'bow'), card('wildwood')]);
    const d = two.find((b) => b.id === 'faction:dragon')!;
    expect([d.count, d.step, d.value, d.active]).toEqual([2, 2, rule.steps.two, true]);
    expect(two.find((b) => b.id === 'faction:wildwood')?.active).toBe(false);
    const four = teamBonusesFor(
      live,
      [1, 2, 3, 4].map(() => card('dragon')),
    );
    expect(four.find((b) => b.id === 'faction:dragon')!.value).toBe(rule.steps.four);
  });

  it('a card with no faction counts for none', () => {
    const list = teamBonusesFor(live, [card(null), card(null)]);
    expect(list.some((b) => b.id.startsWith('faction:'))).toBe(false);
  });

  it('each is a buff of its theme: Dragon gauges, Leviathan longer debuffs, Wildwood Shields and Wards', () => {
    const f = live.moves.teamBonuses.faction;
    expect(f['dragon']!.stat).toBe('burst.fill');
    expect(f['leviathan']!.stat).toBe('move.debuffSeconds');
    expect(f['wildwood']!.stat).toBe('move.shieldPower');
  });

  it('is small: it grows by step and never beats a direction or element bonus on the same stat', () => {
    for (const [id, rule] of Object.entries(live.moves.teamBonuses.faction)) {
      expect(rule.steps.two, id).toBeLessThan(rule.steps.three);
      expect(rule.steps.three, id).toBeLessThan(rule.steps.four);
      const others = [
        ...Object.values(live.moves.teamBonuses.element),
        ...Object.values(live.moves.teamBonuses.direction),
      ];
      for (const o of others)
        if (o.stat === rule.stat && o.kind === rule.kind)
          expect(rule.steps.four, id).toBeLessThanOrEqual(o.steps.four);
    }
  });

  it('stacks with the element bonus and reaches the fight through the modifier pipeline', () => {
    // two Leviathan hero cards: both water, both Leviathan
    const state = stateWith('tide_oracle', 'pearl_duelist');
    const s = loadoutSynergy(state, live);
    expect(s.bonuses.find((b) => b.id === 'element:water')?.active).toBe(true);
    expect(s.bonuses.find((b) => b.id === 'faction:leviathan')?.active).toBe(true);
    const mods = teamBonusModifiers(state, live);
    const m = mods.find((x) => x.source.id === 'team:faction:leviathan')!;
    expect(m.stat).toBe('move.debuffSeconds');
    expect(m.value.toNumber()).toBe(live.moves.teamBonuses.faction['leviathan']!.steps.two);
    expect(mods.some((x) => x.source.id === 'team:element:water')).toBe(true);
    expect(collectModifiers(state, live)).toEqual(expect.arrayContaining([m]));
  });

  it('an Heirloom of the same batch does not count', () => {
    const heir = heirlooms.find((c) => c.batch === 'leviathan')!;
    const state = stateWith('tide_oracle', heir.id);
    const s = loadoutSynergy(state, live);
    expect(s.bonuses.find((b) => b.id === 'faction:leviathan')?.active).toBe(false);
  });
});

describe('move.debuffSeconds: debuffs on the enemy last longer', () => {
  const longer: Modifier[] = [
    {
      stat: 'move.debuffSeconds',
      kind: 'percent',
      value: new Decimal(50),
      scope: { job: 'fighting' },
      source: { kind: 'bond', id: 'test' },
    },
  ];

  it('lengthens Wound, Expose, Weaken and Mark on the enemy, and nothing else', () => {
    // murk_warlock: a Debuffer (Expose and Weaken on its skill), dark (a Mark and an Expose on its ultimate)
    const base = cardMoves(live, 'murk_warlock', open)!;
    const more = cardMoves(live, 'murk_warlock', open, longer)!;
    const debuffs = ['wound', 'expose', 'weaken', 'mark'];
    let checked = 0;
    const pairs = [
      ...base.skill!.effects.map((e, i) => [e, more.skill!.effects[i]!] as const),
      ...base.ult.effects.map((e, i) => [e, more.ult.effects[i]!] as const),
    ];
    for (const [a, b] of pairs) {
      expect(b.value).toBeCloseTo(a.value, 9);
      if (a.seconds === undefined || a.seconds === 0) {
        expect(b.seconds).toBe(a.seconds);
      } else if (a.on === 'enemy' && debuffs.includes(a.kind)) {
        expect(b.seconds!).toBeCloseTo(a.seconds * 1.5, 6);
        checked += 1;
      } else expect(b.seconds!).toBeCloseTo(a.seconds, 9);
    }
    expect(checked).toBeGreaterThanOrEqual(3);
    // a staff's Ward (a buff) is not a debuff
    expect(base.ult.effects.some((e) => e.kind === 'ward' && (e.seconds ?? 0) > 0)).toBe(true);
  });
});

describe('the screens show the faction', () => {
  it('the weapon panel names the direction, the trait and the faction of a T6 card', () => {
    const v = movesView(stateWith('tide_oracle'), live, 'tide_oracle')!;
    expect(v.direction?.id).toBe('healer');
    expect(v.trait?.id).toBe('debuffer');
    expect(v.faction).toEqual({
      id: 'leviathan',
      name: 'Leviathan',
      text: live.moves.factions['leviathan']!.theme,
    });
    expect(v.rows.map((r) => r.kind)).toEqual(['hit', 'skill', 'ult', 'passive', 'passive']);
    expect(v.rows.slice(3).map((r) => [r.label, r.name])).toEqual([
      ['Passive', 'Healer'],
      ['Trait', 'Debuffer'],
    ]);
  });

  it('a card below T6 and an Heirloom show no faction', () => {
    expect(movesView(stateWith('golden_sage'), live, 'golden_sage')!.faction).toBeNull();
    const heir = heirlooms[0]!;
    expect(movesView(stateWith(heir.id), live, heir.id)!.faction).toBeNull();
    expect(cardFaceFor(live, stateWith('golden_sage'), 'golden_sage')!.faction).toBeNull();
  });

  it('the card face carries the direction badge and the faction line', () => {
    const face = cardFaceFor(live, stateWith('murk_warlock'), 'murk_warlock')!;
    expect(face.direction).toMatchObject({ id: 'debuffer', name: 'Debuffer' });
    expect(face.faction).toMatchObject({ id: 'leviathan', name: 'Leviathan' });
    expect(face.faction!.title).toContain(live.moves.factions['leviathan']!.theme);
    // a card with no batch is Dragon
    expect(cardFaceFor(live, stateWith('dawn_champion'), 'dawn_champion')!.faction!.id).toBe(
      'dragon',
    );
  });

  it('the collection entries say the faction', () => {
    const entries = createCardsModel(live).entries(stateWith('tide_oracle', 'golden_sage'));
    expect(entries.find((e) => e.id === 'tide_oracle')!.faction?.name).toBe('Leviathan');
    expect(entries.find((e) => e.id === 'golden_sage')!.faction).toBeNull();
  });

  it('the Loadouts tab lists an active faction bonus, and a hint for a faction one card short', () => {
    const v = synergyView(
      stateWith('tide_oracle', 'pearl_duelist', 'dawn_champion'),
      live,
      'dungeons',
    );
    const rule = live.moves.teamBonuses.faction['leviathan']!;
    const bonus = v.bonuses.find((b) => b.id === 'faction:leviathan')!;
    expect(bonus.active).toBe(true);
    expect(bonus.text).toBe(`${rule.name} (2 cards): +${rule.steps.two}% ${rule.text}`);
    const hint = v.bonuses.find((b) => b.id === 'faction:dragon')!;
    expect(hint.active).toBe(false);
  });
});
