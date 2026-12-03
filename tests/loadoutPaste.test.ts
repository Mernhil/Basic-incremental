import { describe, expect, it } from 'vitest';
import { cloneState, modeSlots, newOwnedCard, pasteModeLoadout, type GameState } from '../src/game';
import { content, freshState } from './helpers';

/** Copy and paste a loadout: the pasted team keeps every card that fits the target mode's rules. */

function own(state: GameState, ids: string[]): void {
  for (const id of ids) state.cards.owned[id] ??= newOwnedCard(content.cardById.get(id)!.tier);
}

function base(): GameState {
  const s = freshState();
  own(s, ['ember_squire', 'rusty_brute', 'alley_cutpurse', 'field_reaper']);
  s.cards.loadouts.fighting = { slots: ['ember_squire', 'rusty_brute', 'alley_cutpurse', null] };
  return s;
}

describe('pasting a loadout', () => {
  it('copies the same cards in the same slots into another mode', () => {
    const s = base();
    const r = pasteModeLoadout(s, content, 'raids', modeSlots(s, 'dungeons'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(modeSlots(r.state, 'raids')).toEqual([
      'ember_squire',
      'rusty_brute',
      'alley_cutpurse',
      null,
    ]);
    expect(r.left).toEqual([]);
  });

  it('leaves out a card that breaks the cost cap, and says which and why', () => {
    const s = base();
    const copied = ['ember_squire', 'rusty_brute', 'alley_cutpurse', 'field_reaper'];
    const r = pasteModeLoadout(s, content, 'raids', copied);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(modeSlots(r.state, 'raids')).toEqual([
      'ember_squire',
      'rusty_brute',
      'alley_cutpurse',
      null,
    ]);
    expect(r.left).toEqual([{ cardId: 'field_reaper', reason: 'over-cost-cap' }]);
  });

  it('leaves out a card the player no longer owns', () => {
    const s = base();
    const r = pasteModeLoadout(s, content, 'arena', ['ember_squire', 'grim_sovereign', null, null]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(modeSlots(r.state, 'arena')).toEqual(['ember_squire', null, null, null]);
    expect(r.left).toEqual([{ cardId: 'grim_sovereign', reason: 'not-owned' }]);
  });

  it('only changes the target mode and does not touch the old state', () => {
    const s = base();
    const before = cloneState(s);
    const r = pasteModeLoadout(s, content, 'training', ['ember_squire', null, null, null]);
    expect(s).toEqual(before);
    if (!r.ok) throw new Error('refused');
    expect(modeSlots(r.state, 'training')[0]).toBe('ember_squire');
    expect(modeSlots(r.state, 'dungeons')).toEqual(modeSlots(s, 'dungeons'));
    expect(modeSlots(r.state, 'raids')).toEqual(modeSlots(s, 'raids'));
  });

  it('refuses a clipboard that is not four slots', () => {
    const r = pasteModeLoadout(base(), content, 'raids', ['ember_squire']);
    expect(r.ok).toBe(false);
  });
});
