import { describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION, MIGRATIONS, createSaveText, readSave } from '../src/game';
import { loadContent } from '../src/data';
import { freshState } from './helpers';

const content = loadContent();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Env = { version: number; state: Record<string, any> };

/** A save as format 54 wrote it: Heirloom shards and a pity counter, no Spire, two team loadouts. */
function asV54(shards: Record<string, number>, scrolls?: string): Env {
  const s = freshState();
  s.cards.loadouts.fighting = { slots: ['ember_squire', null, null, null] };
  const env = JSON.parse(createSaveText(s, 0)) as Env;
  env.version = 54;
  env.state['heirlooms'] = { shards, pity: 17, pulls: 33, trees: {} };
  delete env.state['spire'];
  delete env.state['cards'].modes.spire;
  if (scrolls !== undefined) env.state['resources']['heirloom_scroll'] = scrolls;
  return env;
}

describe('v54 -> v55 (the Spire; Heirloom shards and pity gone)', () => {
  it('is format 55 or later, with a step from 54', () => {
    expect(CURRENT_SAVE_VERSION).toBeGreaterThanOrEqual(55);
    expect(typeof MIGRATIONS[54]).toBe('function');
  });

  it('turns every 3 held shards into one Heirloom Scroll, on top of the scrolls held', () => {
    const env = asV54({ solaris: 10, grimhowl: 20 }, '4');
    const back = readSave(JSON.stringify(env), content).state;
    // 30 shards = 10 scrolls
    expect(back.resources['heirloom_scroll']!.toNumber()).toBe(14);
    expect('shards' in back.heirlooms).toBe(false);
    expect('pity' in back.heirlooms).toBe(false);
  });

  it('drops the part of a scroll, and pays nothing for no shards', () => {
    const odd = readSave(JSON.stringify(asV54({ solaris: 7 }, '0')), content).state;
    expect(odd.resources['heirloom_scroll']!.toNumber()).toBe(2);
    const none = readSave(JSON.stringify(asV54({}, '5')), content).state;
    expect(none.resources['heirloom_scroll']!.toNumber()).toBe(5);
  });

  it('keeps the pulls count and the trees, and has no doors open', () => {
    const back = readSave(JSON.stringify(asV54({ solaris: 3 })), content).state;
    expect(back.heirlooms).toMatchObject({ pulls: 33, doors: null, trees: {} });
  });

  it('starts the Spire at floor 0 with the Dungeons team copied into its loadout', () => {
    const back = readSave(JSON.stringify(asV54({})), content).state;
    expect(back.spire).toEqual({ best: 0 });
    expect(back.cards.modes.spire.slots).toEqual(back.cards.loadouts.fighting.slots);
    expect(back.cards.modes.spire.slots[0]).toBe('ember_squire');
  });

  it('does not change its input and a new save round-trips the Spire and the open doors', () => {
    const env = asV54({ solaris: 9 });
    const before = JSON.stringify(env.state);
    MIGRATIONS[54]!(env.state);
    expect(JSON.stringify(env.state)).toBe(before);
    const s = freshState();
    s.spire.best = 12;
    s.cards.modes.spire = { slots: ['ember_squire', null, null, null] };
    s.heirlooms.doors = ['solaris', 'grimhowl', 'skypiercer'];
    const text = createSaveText(s, 5);
    expect((JSON.parse(text) as Env).version).toBe(CURRENT_SAVE_VERSION);
    const again = readSave(text, content).state;
    expect(again.spire.best).toBe(12);
    expect(again.cards.modes.spire.slots[0]).toBe('ember_squire');
    expect(again.heirlooms.doors).toEqual(['solaris', 'grimhowl', 'skypiercer']);
  });
});
