import { describe, expect, it } from 'vitest';
import { MOVE_EFFECT_KINDS } from '../src/data/schemas';
import { EFFECT_WORDS, effectChips, effectSide } from '../src/game/moves';

describe('effect look (buffs and debuffs)', () => {
  it('sorts every effect kind into a buff or a debuff', () => {
    for (const k of MOVE_EFFECT_KINDS) expect(['buff', 'debuff']).toContain(effectSide(k));
  });
  it('puts what hurts or weakens the enemy in debuffs, the rest in buffs', () => {
    for (const k of ['wound', 'expose', 'weaken', 'stagger', 'mark', 'execute'] as const)
      expect(effectSide(k)).toBe('debuff');
    for (const k of [
      'rally',
      'haste',
      'focus',
      'charge',
      'heal',
      'regen',
      'shield',
      'drain',
      'ward',
    ] as const)
      expect(effectSide(k)).toBe('buff');
  });
  it('makes one chip per kind with its word and side, buffs first', () => {
    const chips = effectChips(['wound', 'ward', 'haste']);
    expect(chips.map((c) => c.kind)).toEqual(['ward', 'haste', 'wound']);
    expect(chips[0]).toEqual({ kind: 'ward', word: EFFECT_WORDS.ward, side: 'buff' });
    expect(chips[2]!.side).toBe('debuff');
  });
  it('gives nothing for no effects', () => {
    expect(effectChips([])).toEqual([]);
  });
});
