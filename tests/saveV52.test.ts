import { describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION, createSaveText, readSave } from '../src/game';
import { loadContent } from '../src/data';
import { freshState } from './helpers';

const content = loadContent();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Env = { version: number; state: Record<string, any> };

/** A save as format 51 wrote it: no per-mode loadouts. */
function asV51(team: (string | null)[], dummy: (string | null)[]): Env {
  const s = freshState();
  s.cards.loadouts.fighting = { slots: team };
  s.dummy.team = dummy;
  const env = JSON.parse(createSaveText(s, 0)) as Env;
  env.version = 51;
  delete env.state['cards'].modes;
  return env;
}

describe('v51 -> v52 (a loadout per mode)', () => {
  it('is format 52 or later', () => {
    expect(CURRENT_SAVE_VERSION).toBeGreaterThanOrEqual(52);
  });

  it('copies the current team into Raids and Arena, and into an empty Training team', () => {
    const team = ['ember_squire', null, null, null];
    const back = readSave(JSON.stringify(asV51(team, [null, null, null, null])), content).state;
    expect(back.cards.loadouts.fighting.slots).toEqual(team);
    expect(back.cards.modes.raids.slots).toEqual(team);
    expect(back.cards.modes.arena.slots).toEqual(team);
    expect(back.dummy.team).toEqual(team);
  });

  it('keeps a Training team the player already set', () => {
    const env = asV51(['ember_squire', null, null, null], [null, 'ember_squire', null, null]);
    const back = readSave(JSON.stringify(env), content).state;
    expect(back.dummy.team).toEqual([null, 'ember_squire', null, null]);
    expect(back.cards.modes.raids.slots).toEqual(['ember_squire', null, null, null]);
  });

  it('the modes are separate copies and round-trip on their own', () => {
    const s = freshState();
    const lead = s.cards.loadouts.fighting.slots[0] ?? null;
    s.cards.modes.raids = { slots: [null, null, null, lead] };
    const back = readSave(createSaveText(s, 0), content).state;
    expect(back.cards.modes.raids.slots).toEqual([null, null, null, lead]);
    expect(back.cards.modes.arena.slots).toEqual(s.cards.loadouts.fighting.slots);
  });

  it('a mode keeps only owned fighting cards, once each', () => {
    const env = asV51(['ember_squire', null, null, null], [null, null, null, null]);
    env.version = 52;
    env.state['cards'].modes = {
      raids: { slots: ['ember_squire', 'ember_squire', 'not_a_card', null] },
      arena: { slots: [null, null, null, null] },
    };
    const back = readSave(JSON.stringify(env), content).state;
    expect(back.cards.modes.raids.slots).toEqual(['ember_squire', null, null, null]);
  });
});
