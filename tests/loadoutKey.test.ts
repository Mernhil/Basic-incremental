import { describe, expect, it } from 'vitest';
import { loadoutKey } from '../src/renderer/src/pages/loadoutKey';
import { freshState } from './helpers';

describe('the duel hand rebuild key', () => {
  it('changes when a border or finish is worn, so the fight cards are drawn again', () => {
    const state = freshState();
    const before = loadoutKey(state);
    const next = structuredClone(state);
    next.cosmetics.loadout.slots['border'] = { id: 'verdant_border', level: 1 };
    expect(loadoutKey(next)).not.toBe(before);
    const perCard = structuredClone(state);
    perCard.cosmetics.loadout.cards['sunrider'] = { border: { id: 'vine_border', level: 1 } };
    expect(loadoutKey(perCard)).not.toBe(before);
    expect(loadoutKey(structuredClone(state))).toBe(before);
  });
});
