import { describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION, createSaveText, readSave } from '../src/game';
import { loadContent } from '../src/data';
import { freshState } from './helpers';

const content = loadContent();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Env = { version: number; state: Record<string, any> };

/** A save as format 52 wrote it: a team remembered for each dungeon. */
function asV52(current: (string | null)[]): Env {
  const s = freshState();
  s.cards.loadouts.fighting = { slots: current };
  const env = JSON.parse(createSaveText(s, 0)) as Env;
  env.version = 52;
  env.state['presets'] = {
    dungeons: {
      mossy_cellar: { slots: ['ember_squire', null, null, null] },
      ember_crypt: { slots: [null, 'ember_squire', null, null] },
    },
  };
  return env;
}

describe('v52 -> v53 (one loadout for all dungeons)', () => {
  it('is format 53 or later', () => {
    expect(CURRENT_SAVE_VERSION).toBeGreaterThanOrEqual(53);
  });

  it('keeps the current team as the one Dungeons loadout and forgets the per-dungeon teams', () => {
    const team = [null, null, 'ember_squire', null];
    const back = readSave(JSON.stringify(asV52(team)), content).state;
    expect(back.cards.loadouts.fighting.slots).toEqual(team);
    expect('presets' in back).toBe(false);
  });

  it('a new save writes no per-dungeon teams', () => {
    const env = JSON.parse(createSaveText(freshState(), 0)) as Env;
    expect(env.version).toBe(CURRENT_SAVE_VERSION);
    expect(env.state['presets']).toBeUndefined();
  });
});
