import { describe, expect, it } from 'vitest';
import {
  arenaHasTeam,
  buildTeam,
  cardCost,
  cloneState,
  collectModifiers,
  loadoutCostCap,
  modeSlots,
  modeView,
  newOwnedCard,
  ownPower,
  setDummyCard,
  setModeSlot,
  type GameState,
} from '../src/game';
import { content, freshState } from './helpers';

/** A loadout per mode (DESIGN.md section 2, Fights): Dungeons, Raids, Arena and Training. */

const TEAM = ['ember_squire', 'alley_cutpurse'];

function own(state: GameState, ids: string[]): void {
  for (const id of ids) state.cards.owned[id] ??= newOwnedCard(content.cardById.get(id)!.tier);
}

function base(): GameState {
  const s = freshState();
  own(s, ['ember_squire', 'alley_cutpurse', 'field_reaper', 'rusty_brute', 'alley_cutpurse']);
  s.cards.loadouts.fighting = { slots: ['ember_squire', 'alley_cutpurse', null, null] };
  s.cards.modes = {
    raids: { slots: [...s.cards.loadouts.fighting.slots] },
    arena: { slots: [...s.cards.loadouts.fighting.slots] },
    spire: { slots: [...s.cards.loadouts.fighting.slots] },
  };
  return s;
}

describe('loadout modes', () => {
  it('a new game starts every mode with a copy of the team', () => {
    const s = freshState();
    expect(s.cards.modes.raids.slots).toEqual(s.cards.loadouts.fighting.slots);
    expect(s.cards.modes.arena.slots).toEqual(s.cards.loadouts.fighting.slots);
    expect(s.cards.modes.raids).not.toBe(s.cards.loadouts.fighting);
  });

  it('changing the Raids loadout leaves Dungeons, Arena and Training as they are', () => {
    const s = base();
    const r = setModeSlot(s, content, 'raids', 2, 'field_reaper');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(modeSlots(r.state, 'raids')).toEqual([
      'ember_squire',
      'alley_cutpurse',
      'field_reaper',
      null,
    ]);
    expect(modeSlots(r.state, 'dungeons')).toEqual(['ember_squire', 'alley_cutpurse', null, null]);
    expect(modeSlots(r.state, 'arena')).toEqual(['ember_squire', 'alley_cutpurse', null, null]);
    expect(modeSlots(r.state, 'training')).toEqual(modeSlots(s, 'training'));
    expect(s.cards.modes.raids.slots[2]).toBeNull(); // the old state is untouched
  });

  it('changing Dungeons leaves Raids and Arena as they are', () => {
    const s = base();
    const r = setModeSlot(s, content, 'dungeons', 2, 'field_reaper');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(modeSlots(r.state, 'dungeons')[2]).toBe('field_reaper');
    expect(modeSlots(r.state, 'raids')[2]).toBeNull();
    expect(modeSlots(r.state, 'arena')[2]).toBeNull();
  });

  it('one card may sit in several modes at once', () => {
    const s = base();
    const a = setModeSlot(s, content, 'raids', 2, 'field_reaper');
    if (!a.ok) throw new Error(a.reason);
    const b = setModeSlot(a.state, content, 'arena', 3, 'field_reaper');
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    expect(modeSlots(b.state, 'raids')).toContain('field_reaper');
    expect(modeSlots(b.state, 'arena')).toContain('field_reaper');
  });

  it('a card moves inside its own mode like in the Dungeons loadout (swap)', () => {
    const s = base();
    const r = setModeSlot(s, content, 'arena', 1, 'ember_squire');
    expect(r.ok && modeSlots(r.state, 'arena')).toEqual([
      'alley_cutpurse',
      'ember_squire',
      null,
      null,
    ]);
  });

  it('empties a slot with null', () => {
    const r = setModeSlot(base(), content, 'raids', 0, null);
    expect(r.ok && modeSlots(r.state, 'raids')).toEqual([null, 'alley_cutpurse', null, null]);
  });

  it('each mode respects the cost cap on its own', () => {
    const s = base();
    const cap = loadoutCostCap(s, content, 'fighting');
    const ids = ['ember_squire', 'alley_cutpurse', 'field_reaper', 'rusty_brute'];
    const cost = (l: readonly (string | null)[]): number =>
      l.reduce((n, id) => n + (id ? cardCost(content, id, s.cards.owned[id]) : 0), 0);
    expect(cost(ids)).toBeGreaterThan(cap); // the premise: all four do not fit
    expect(cost(modeSlots(s, 'dungeons'))).toBeLessThanOrEqual(cap);
    let t = s;
    let reason: string | null = null;
    for (let i = 0; i < 4; i++) {
      const r = setModeSlot(t, content, 'raids', i, ids[i]!);
      if (!r.ok) {
        reason = r.reason;
        break;
      }
      t = r.state;
    }
    expect(reason).toBe('over-cost-cap');
    expect(cost(modeSlots(t, 'raids'))).toBeLessThanOrEqual(cap);
    // Training has the same cap
    let u = s;
    let trainingReason: string | null = null;
    for (let i = 0; i < 4; i++) {
      const r = setModeSlot(u, content, 'training', i, ids[i]!);
      if (!r.ok) {
        trainingReason = r.reason;
        break;
      }
      u = r.state;
    }
    expect(trainingReason).toBe('over-cost-cap');
  });

  it('refuses a card that is not owned or not a fighting card', () => {
    const s = base();
    expect(setModeSlot(s, content, 'raids', 0, 'seraph_lancer').ok).toBe(false);
    expect(setModeSlot(s, content, 'arena', 0, 'apprentice_feller').ok).toBe(false);
  });

  it('Training is the dummy team: it reads and writes the trial slots', () => {
    const s = base();
    const r = setModeSlot(s, content, 'training', 0, 'field_reaper');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(modeSlots(r.state, 'training')[0]).toBe('field_reaper');
    expect(r.state.dummy.team[0]).toBe('field_reaper');
    expect(modeSlots(r.state, 'dungeons')[0]).toBe('ember_squire');
    const d = setDummyCard(s, content, 1, 'field_reaper');
    expect(d.ok && modeSlots(d.state, 'training')[1]).toBe('field_reaper');
  });

  it('the Arena and Raids fight with their own loadout; the view leaves the real state alone', () => {
    const s = base();
    const r = setModeSlot(s, content, 'arena', 2, 'field_reaper');
    if (!r.ok) throw new Error(r.reason);
    const view = modeView(r.state, 'arena');
    const arenaIds = buildTeam(view, content, collectModifiers(view, content), 'arena').map(
      (c) => c.id,
    );
    expect(arenaIds).toContain('field_reaper');
    const dungeonIds = buildTeam(r.state, content, collectModifiers(r.state, content), null).map(
      (c) => c.id,
    );
    expect(dungeonIds).not.toContain('field_reaper');
    expect(view.cards.loadouts.fighting.slots).toEqual(modeSlots(r.state, 'arena'));
    expect(r.state.cards.loadouts.fighting.slots).toEqual([
      'ember_squire',
      'alley_cutpurse',
      null,
      null,
    ]);
    expect(modeView(r.state, 'dungeons')).toBe(r.state);
  });

  it('the arena has no team when only its own loadout is empty', () => {
    const s = base();
    s.cards.modes.arena = { slots: [null, null, null, null] };
    expect(arenaHasTeam(s, content)).toBe(false);
    expect(ownPower(s, content)).toBe(0);
    s.cards.modes.arena = { slots: [...TEAM, null, null] };
    expect(arenaHasTeam(s, content)).toBe(true);
    expect(cloneState(s).cards.modes.arena.slots).toEqual([...TEAM, null, null]);
  });
});
