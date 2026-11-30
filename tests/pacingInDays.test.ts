import { describe, expect, it } from 'vitest';
import { loadContent } from '../src/data';
import {
  LOGIN_FIRST_SESSION_SECONDS,
  LOGIN_SESSION_SECONDS,
  loginWindow,
  MILESTONES,
  runSim,
} from '../scripts/sim/sim';

const content = loadContent();

describe('pacing in days, with walls: the logins profile', () => {
  it('has three sessions a day, the first of the first day an hour long', () => {
    expect(loginWindow(10)).toEqual({ inSession: true, until: LOGIN_FIRST_SESSION_SECONDS });
    expect(loginWindow(LOGIN_FIRST_SESSION_SECONDS + 1).inSession).toBe(false);
    expect(loginWindow(5 * 3600 + 60)).toEqual({
      inSession: true,
      until: 5 * 3600 + LOGIN_SESSION_SECONDS,
    });
    // after the last session of a day the next one is the next morning
    expect(loginWindow(20 * 3600)).toEqual({ inSession: false, until: 24 * 3600 });
  });

  it('does not count the starter weapon as a pulled Silver, Gold, Prismatic or Mythic card', () => {
    const run = runSim(content, {
      hours: 0,
      newGame: true,
      starter: 'geodefall',
      profile: 'logins',
    });
    for (const id of ['first_silver', 'first_gold', 'first_prismatic', 'first_star6']) {
      expect(run.hits[id]).toBeNull();
    }
  });

  it('plans the content in days: the last milestone is about day 21 to 28', () => {
    const last = MILESTONES.find((m) => m.id === 'exhausted')!;
    expect(last.targetHours).toBe(21 * 24);
    expect(last.toHours).toBe(28 * 24);
  });

  it('a fresh save clears the tutorial area in minutes and Mossy Cellar by about a quarter hour', () => {
    const run = runSim(content, {
      hours: 0.6,
      seed: 1,
      stepSeconds: 5,
      newGame: true,
      starter: 'geodefall',
      profile: 'logins',
    });
    expect(run.log.tutorial!.clearedAt!).toBeLessThan(6 * 60);
    expect(run.hits['first_summon']!).toBeLessThan(0.1 * 3600);
    expect(run.hits['clear_d1']!).toBeLessThan(0.33 * 3600);
    // the first wall comes after it: Ember Crypt is not cleared in the first hour
    expect(run.hits['clear_d2']).toBeNull();
  }, 60_000);
});
