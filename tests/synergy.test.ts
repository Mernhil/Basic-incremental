import { describe, expect, it } from 'vitest';
import {
  applyMoves,
  cardMoves,
  cardTags,
  collectModifiers,
  Decimal,
  loadoutSynergy,
  newOwnedCard,
  teamBonusModifiers,
  teamBonusesFor,
  teamCombos,
  type CardMoves,
  type MoveFighter,
} from '../src/game';
import type { MoveEffect } from '../src/data';
import { loadContent } from '../src/data';
import { content, freshState } from './helpers';

/** The shipped kits (the helper's content pins them to their old effects). */
const real = loadContent();

/** Abilities read at a glance and combine (DESIGN.md): setup and payoff tags, the combos the loadout
 *  makes and the team bonuses of cards that belong together. Numbers are tuning; these test rules. */

const moves = (effects: MoveEffect[]): CardMoves => ({
  kind: 'sword',
  element: 'fire',
  direction: null,
  passives: [],
  skill: null,
  ult: { name: 'Test', strike: 1, effects },
});
const mark: MoveEffect = { kind: 'mark', on: 'enemy', value: 0.2, seconds: 6 };
const payoff: MoveEffect = { kind: 'rally', on: 'self', value: 0.25, seconds: 6, needs: 'mark' };
const fighter = (m: CardMoves): MoveFighter => ({
  row: 'front',
  interval: 1,
  fill: 10,
  size: 10,
  hit: new Decimal(100),
  signature: new Decimal(100),
  maxHealth: new Decimal(1000),
  critChance: 0,
  critDamage: new Decimal(1),
  element: 'fire',
  resisted: 0,
  moves: m,
});

describe('setups and payoffs on a card', () => {
  it('names what a card sets up and what it pays off', () => {
    expect(cardTags(content, moves([mark]))).toEqual({ setsUp: ['mark'], paysOff: [] });
    expect(cardTags(content, moves([payoff]))).toEqual({ setsUp: [], paysOff: ['mark'] });
    expect(cardTags(content, null)).toEqual({ setsUp: [], paysOff: [] });
  });

  it('a payoff names a setup that a combo lists', () => {
    const setups = new Set(real.moves.combos.map((c) => c.setup));
    const needs: string[] = [];
    // payoffs belong to directions, not weapon kits (card directions, 2026-12-04)
    for (const dir of Object.values(real.moves.directions))
      for (const step of Object.values(dir.ladder))
        for (const e of step) if (e.needs) needs.push(e.needs);
    expect(needs.length).toBeGreaterThan(0);
    for (const n of needs) expect(setups.has(n as never), n).toBe(true);
  });

  it('a skill that is not open sets up and pays off nothing', () => {
    const m = moves([]);
    m.skill = { name: 'S', every: 5, strike: 1, effects: [mark], open: false };
    expect(cardTags(content, m).setsUp).toEqual([]);
    m.skill.open = true;
    expect(cardTags(content, m).setsUp).toEqual(['mark']);
  });
});

describe('a payoff counts only while its setup is up', () => {
  it('a card that pays off Mark hits harder with a Mark on the enemy', () => {
    const alone = applyMoves([fighter(moves([payoff]))])[0]!;
    const withMark = applyMoves([fighter(moves([payoff])), fighter(moves([mark]))])[0]!;
    expect(alone.hit.toNumber()).toBeCloseTo(100, 5);
    expect(withMark.hit.gt(alone.hit)).toBe(true);
  });
});

describe('the combos a team makes', () => {
  it('is active with both pieces, and names the missing piece otherwise', () => {
    const find = (list: ReturnType<typeof teamCombos>) => list.find((c) => c.id === 'mark_strike')!;
    expect(find(teamCombos(content, [moves([mark]), moves([payoff])])).state).toBe('active');
    expect(find(teamCombos(content, [moves([payoff])])).state).toBe('needs-setup');
    expect(find(teamCombos(content, [moves([mark])])).state).toBe('needs-payoff');
    expect(teamCombos(content, [moves([])]).find((c) => c.id === 'mark_strike')).toBeUndefined();
  });

  it('one card can hold both pieces', () => {
    const both = teamCombos(content, [moves([mark, payoff])]);
    expect(both.find((c) => c.id === 'mark_strike')?.state).toBe('active');
  });
});

describe('team bonuses', () => {
  const fire = { element: 'fire' as const, kind: 'sword' };
  it('three Fire cards give the Fire bonus at its third step', () => {
    const list = teamBonusesFor(content, [fire, fire, fire, { element: 'water', kind: 'bow' }]);
    const f = list.find((b) => b.id === 'element:fire')!;
    expect(f.count).toBe(3);
    expect(f.value).toBe(content.moves.teamBonuses.element.fire.steps.three);
    expect(f.active).toBe(true);
  });

  it('one card alone gives nothing; cards with no element have no element bonus', () => {
    expect(
      teamBonusesFor(content, [fire, { element: null, kind: 'bow' }]).filter((b) => b.active),
    ).toEqual([]);
    const none = { element: null, kind: 'sword' };
    const list = teamBonusesFor(content, [none, none]);
    expect(list.some((b) => b.id.startsWith('element:'))).toBe(false);
    expect(list.find((b) => b.id === 'family:sword')?.active).toBe(true);
  });

  it('the bonus reaches the fight through the modifier pipeline', () => {
    const state = freshState();
    const fireCards = content.cards.filter(
      (c) => c.job === 'fighting' && 'element' in c && c.element === 'fire',
    );
    expect(fireCards.length).toBeGreaterThanOrEqual(3);
    const ids = fireCards.slice(0, 3).map((c) => c.id);
    for (const id of ids) state.cards.owned[id] = newOwnedCard(content.cardById.get(id)!.tier);
    state.cards.loadouts.fighting = { slots: [ids[0]!, ids[1]!, ids[2]!, null] };
    const mods = teamBonusModifiers(state, content);
    const dmg = mods.find(
      (m) => m.stat === 'combat.damage' && m.source.id === 'team:element:fire',
    )!;
    expect(dmg.value.toNumber()).toBe(content.moves.teamBonuses.element.fire.steps.three);
    expect(collectModifiers(state, content)).toEqual(expect.arrayContaining([dmg]));
    expect(loadoutSynergy(state, content).bonuses.some((b) => b.id === 'element:fire')).toBe(true);
  });

  it('a loadout with a card in no slot reads as empty', () => {
    const s = loadoutSynergy(freshState(), content);
    expect(s.combos.every((c) => c.state !== 'active')).toBe(true);
  });
});

describe('cards in the content', () => {
  it('shipped Prismatic cards carry the payoffs of their direction', () => {
    const open = { ...newOwnedCard('prismatic'), skillOpen: true };
    const of = (direction: string) =>
      real.cards.find(
        (c) => c.job === 'fighting' && c.tier === 'prismatic' && c.direction === direction,
      )!;
    const burst = cardTags(real, cardMoves(real, of('burst').id, open));
    expect(burst.paysOff).toEqual(expect.arrayContaining(['mark', 'wound']));
    expect(cardTags(real, cardMoves(real, of('buffer').id, open)).paysOff).toContain('ward');
    expect(cardTags(real, cardMoves(real, of('healer').id, open)).paysOff).toContain('shield');
    const wood = cardMoves(content, 'hedge_acolyte', newOwnedCard('wood'))!;
    expect(cardTags(content, wood)).toEqual({ setsUp: [], paysOff: [] });
  });
});
