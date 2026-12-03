import { describe, expect, it } from 'vitest';
import { loadContent } from '../src/data';
import {
  accountInfo,
  createInitialState,
  createSaveText,
  CURRENT_SAVE_VERSION,
  Decimal,
  grantAccountXp,
  loadoutCapAtLevel,
  readSave,
  settleAccount,
  xpToNextAccountLevel,
} from '../src/game';

const content = loadContent();
const L = content.account.levels;

/** DESIGN.md Account level rework: a cap of about 500 and a flatter XP curve in four bands. */
describe('the account level curve', () => {
  it('stops at a cap of about 500, in the four bands the design names', () => {
    expect(L.cap).toBe(500);
    expect(L.bands.map((b) => b.upTo)).toEqual([50, 100, 200, 500]);
  });

  it('costs XP for every level below the cap, never less than the level before inside a band', () => {
    for (let level = 1; level < L.cap; level++) {
      const need = xpToNextAccountLevel(content, level);
      expect(need.gt(0)).toBe(true);
      if (level > 1)
        expect(need.gte(xpToNextAccountLevel(content, level - 1).mul(0.999))).toBe(true);
    }
  });

  it('is much flatter than the old 12% a level', () => {
    const ratio = xpToNextAccountLevel(content, 499).div(xpToNextAccountLevel(content, 1));
    expect(ratio.lt(Decimal.pow(1.12, 498).div(1e6))).toBe(true);
  });

  it('has no next level at the cap', () => {
    expect(xpToNextAccountLevel(content, L.cap).eq(0)).toBe(true);
  });
});

describe('at the cap', () => {
  it('gains no XP and never levels past it', () => {
    const state = createInitialState(content);
    state.account.level = L.cap;
    grantAccountXp(state, content, new Decimal(1e30), []);
    expect(state.account.xp.eq(0)).toBe(true);
    settleAccount(state, content);
    expect(state.account.level).toBe(L.cap);
    const info = accountInfo(state, content);
    expect(info.capped).toBe(true);
    expect(info.progress).toBe(1);
  });

  it('stops a big grant exactly at the cap', () => {
    const state = createInitialState(content);
    state.account.xp = new Decimal(1e300);
    settleAccount(state, content);
    expect(state.account.level).toBe(L.cap);
    expect(state.account.xp.eq(0)).toBe(true);
  });
});

describe('the loadout cost cap over the bands', () => {
  it('rises through all four bands and tops out at the top only in the endgame band', () => {
    const top = content.account.loadoutCostCapTop;
    const at = (l: number): number => loadoutCapAtLevel(content, l);
    expect(at(1)).toBe(6);
    expect(at(50)).toBeLessThan(at(100));
    expect(at(100)).toBeLessThan(at(200));
    expect(at(200)).toBeLessThan(at(300));
    expect(at(300)).toBe(top);
    expect(at(500)).toBe(top);
    expect(at(200)).toBeLessThan(top);
  });
});

describe('the reward track', () => {
  it('has rewards in every band, not only the first 50 levels', () => {
    const levels = content.account.rewardTrack.map((e) => e.level);
    for (const [from, to] of [
      [2, 50],
      [51, 100],
      [101, 200],
      [201, 500],
    ] as const) {
      expect(levels.some((l) => l >= from && l <= to)).toBe(true);
    }
    expect(Math.max(...levels)).toBeLessThanOrEqual(500);
  });
});

describe('the track row', () => {
  it('ends at the level cap', async () => {
    const { rewardTrack } = await import('../src/game');
    const state = createInitialState(content);
    state.account.level = L.cap;
    const rows = rewardTrack(state, content);
    expect(rows[rows.length - 1]!.level).toBe(L.cap);
  });
});

describe('save format 54 (account level cap)', () => {
  const state = createInitialState(content);
  state.account.level = 900;
  state.account.xp = new Decimal(12345);
  const parsed = JSON.parse(createSaveText(state, 5_000)) as {
    version: number;
    state: { account: { level: number } };
  };
  parsed.version = 53;
  const loaded = readSave(JSON.stringify(parsed), content);

  it('is newer than 53', () => {
    expect(CURRENT_SAVE_VERSION).toBeGreaterThanOrEqual(54);
  });

  it('puts a level above the cap at the cap with no XP', () => {
    expect(loaded.state.account.level).toBe(L.cap);
    expect(loaded.state.account.xp.eq(0)).toBe(true);
  });

  it('leaves a level under the cap and its XP alone', () => {
    const low = createInitialState(content);
    low.account.level = 144;
    low.account.xp = new Decimal(777);
    const p = JSON.parse(createSaveText(low, 5_000)) as { version: number };
    p.version = 53;
    const r = readSave(JSON.stringify(p), content);
    expect(r.state.account.level).toBe(144);
    expect(r.state.account.xp.eq(777)).toBe(true);
  });
});
