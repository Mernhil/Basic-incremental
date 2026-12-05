import { describe, expect, it } from 'vitest';
import { loadContent } from '../src/data';
import { newOwnedCard } from '../src/game';
import { cardFaceFor } from '../src/renderer/src/pages/cardFaceModel';
import { createCardsModel } from '../src/renderer/src/pages/cardsAdapter';
import { movesView, passiveText } from '../src/renderer/src/pages/movesModel';
import { synergyView } from '../src/renderer/src/pages/synergyModel';
import { freshState } from './helpers';

/** Card directions on the screens (DESIGN.md Every card has a direction), with the shipped data. */
const live = loadContent({ uiLooksVaulted: false });
const GOLD_STAFF = 'golden_sage';
const PRISM_STAFF = 'kaleido_weaver';

function stateWith(...ids: string[]) {
  const state = freshState();
  for (const id of ids)
    state.cards.owned[id] = { ...newOwnedCard(live.cardById.get(id)!.tier), skillOpen: true };
  return state;
}

describe('the weapon panel shows the direction', () => {
  it('names the main direction and lists its passive after the three attacks', () => {
    const v = movesView(stateWith(GOLD_STAFF), live, GOLD_STAFF)!;
    expect(v.direction).toEqual({
      id: 'buffer',
      name: 'Buffer',
      text: live.moves.directions.buffer.text,
    });
    expect(v.trait).toBeNull();
    expect(v.rows.map((r) => r.kind)).toEqual(['hit', 'skill', 'ult', 'passive']);
    expect(v.rows[1]!.name).toBe('Rally');
    expect(v.rows[2]!.name).toBe('Mend');
    const passive = v.rows[3]!;
    expect([passive.label, passive.name]).toEqual(['Passive', 'Buffer']);
    expect(passive.effects).toEqual(['Allies under Rally gain 1 gauge when they crit']);
  });

  it('a second trait is its own, weaker line', () => {
    const v = movesView(stateWith(PRISM_STAFF), live, PRISM_STAFF)!;
    expect(v.direction?.id).toBe('battery');
    expect(v.trait?.id).toBe('healer');
    const rows = v.rows.filter((r) => r.kind === 'passive');
    expect(rows.map((r) => [r.label, r.name])).toEqual([
      ['Passive', 'Battery'],
      ['Trait', 'Healer'],
    ]);
  });

  it('a Wood card names the skill its direction gives later, and still shows its passive', () => {
    const v = movesView(stateWith('hedge_acolyte'), live, 'hedge_acolyte')!;
    expect(v.rows[1]!.state).toBe('none');
    expect(v.rows[1]!.name).toBe(live.moves.directions.healer.skill.name);
    expect(v.rows.at(-1)!.kind).toBe('passive');
  });

  it('an Heirloom has no badge and no passive line yet', () => {
    const t6 = live.cards.find((c) => c.job === 'fighting' && c.tier === 'heirloom')!;
    const v = movesView(stateWith(t6.id), live, t6.id)!;
    expect(v.direction).toBeNull();
    expect(v.rows.some((r) => r.kind === 'passive')).toBe(false);
  });

  it('words each kind of passive line', () => {
    expect(passiveText({ kind: 'heal', on: 'lowest', value: 0.06, per: 'ult' }, null)).toBe(
      'With its ultimate: heals the card with the least health 6% of its health',
    );
    expect(passiveText({ kind: 'weaken', on: 'enemy', value: 0.04, per: 'always' }, null)).toBe(
      'Weaken: the enemy deals 4% less for the whole fight',
    );
    // a small share keeps one decimal instead of reading 0% or 1%
    expect(passiveText({ kind: 'regen', on: 'self', value: 0.0064, per: 'always' }, null)).toBe(
      'Regen: itself gets back 0.6% of max health a second for the whole fight',
    );
  });
});

describe('the card and the Cards page show the direction', () => {
  it('the card face carries the badge of a card with a direction', () => {
    const face = cardFaceFor(live, stateWith(GOLD_STAFF), GOLD_STAFF)!;
    expect(face.direction).toMatchObject({ id: 'buffer', name: 'Buffer' });
    expect(face.direction!.title).toContain(live.moves.directions.buffer.text);
    const worker = live.cards.find((c) => c.job !== 'fighting')!;
    expect(cardFaceFor(live, freshState(), worker.id)!.direction).toBeNull();
  });

  it('every entry of the collection says its direction and trait, for the filter', () => {
    const entries = createCardsModel(live).entries(stateWith(GOLD_STAFF, PRISM_STAFF));
    const by = (id: string) => entries.find((e) => e.id === id)!;
    expect(by(GOLD_STAFF).direction?.id).toBe('buffer');
    expect(by(GOLD_STAFF).trait).toBeNull();
    expect(by(PRISM_STAFF).trait?.id).toBe('healer');
    expect(entries.filter((e) => e.direction?.id === 'buffer').length).toBeGreaterThanOrEqual(5);
  });

  it('the Loadouts tab lists an active direction bonus', () => {
    const shielders = live.cards
      .filter((c) => c.job === 'fighting' && c.direction === 'shielder')
      .slice(0, 2)
      .map((c) => c.id);
    const state = stateWith(...shielders);
    state.cards.loadouts.fighting = { slots: [shielders[0]!, shielders[1]!, null, null] };
    const v = synergyView(state, live, 'dungeons');
    const bonus = v.bonuses.find((b) => b.id === 'direction:shielder')!;
    expect(bonus.active).toBe(true);
    expect(bonus.text).toBe('Shielders (2 cards): +10% bigger Shields and Wards');
  });
});
