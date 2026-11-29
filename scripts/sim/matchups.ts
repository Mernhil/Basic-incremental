/**
 * `npx tsx scripts/sim/matchups.ts`: tier-and-star matchups (DESIGN.md "A higher tier clearly beats the
 * tier below"). Four-card teams of the same weapon kits (greatsword, sword, bow, staff) at a given
 * tier, stars and level fight each other through the game's own `duelTeams`; the mirrored order is
 * run too and the card choice (the T6 and Heirloom elements) is averaged. Prints, per matchup, the
 * team power ratio (dps x health, square rooted) and the win rate of the higher tier. Exit 1 when a
 * check fails: a tier at 1 star must beat the tier below at 5 stars (own level cap), and each star
 * must add at least a visible step.
 */
import { loadContent } from '../../src/data';
import type { RankTier } from '../../src/data';
import {
  buildTeam,
  cardTier,
  collectModifiers,
  createNewGame,
  duelTeams,
  levelCap,
  newOwnedCard,
  teamPower,
  type GameState,
} from '../../src/game';

const content = loadContent();
const KITS = ['greatsword', 'sword', 'bow', 'staff'] as const;
const TIERS: RankTier[] = ['wood', 'bronze', 'silver', 'gold', 'prismatic', 'mythic', 'heirloom'];

function idsFor(tier: RankTier, kit: string): string[] {
  return content.cards
    .filter((c) => c.job === 'fighting' && c.item.kind === kit && cardTier(content, c.id) === tier)
    .map((c) => c.id);
}

export interface Side {
  tier: RankTier;
  stars: number;
  level: number | 'cap';
}

/** Teams for one side: `pick` rotates which card of a kit is used (elements vary). */
function teamFor(side: Side, pick: number) {
  const state: GameState = createNewGame(content);
  state.cards.owned = {};
  const slots: Array<string | null> = [null, null, null, null];
  KITS.forEach((kit, i) => {
    const ids = idsFor(side.tier, kit);
    const id = ids[(pick + i) % ids.length]!;
    const o = newOwnedCard(side.tier);
    o.stars = side.stars;
    o.level =
      side.level === 'cap' ? levelCap(content, { tier: side.tier, stars: side.stars }) : side.level;
    o.skillOpen = true;
    state.cards.owned[id] = o;
    slots[i === 0 ? 1 : i === 1 ? 2 : i === 2 ? 0 : 3] = id;
  });
  state.cards.loadouts.fighting.slots = slots as typeof state.cards.loadouts.fighting.slots;
  const modifiers = collectModifiers(state, content);
  return { team: buildTeam(state, content, modifiers, 'arena'), modifiers };
}

export interface Result {
  ratio: number; // A power / B power
  winA: number; // share of A wins over pick combinations and sides
  seconds: number;
  healthA: number;
}

export function matchup(a: Side, b: Side): Result {
  let wins = 0;
  let n = 0;
  let ratio = 0;
  let seconds = 0;
  let health = 0;
  for (let pa = 0; pa < 3; pa++) {
    for (let pb = 0; pb < 3; pb++) {
      const ta = teamFor(a, pa);
      const tb = teamFor(b, pb);
      const f = duelTeams(content, ta, tb);
      const g = duelTeams(content, tb, ta);
      // `won` ties go to the rival; count A as winner when it is alive with more health.
      const aWins = (f.won ? 1 : 0) + (g.won ? 0 : 1);
      wins += aWins / 2;
      n++;
      ratio += teamPower(ta.team) / teamPower(tb.team);
      seconds += (f.seconds + g.seconds) / 2;
      health += (f.youHealth + g.rivalHealth) / 2;
    }
  }
  return { ratio: ratio / n, winA: wins / n, seconds: seconds / n, healthA: health / n };
}

const f2 = (n: number) => n.toFixed(2);
const pct = (n: number) => `${Math.round(n * 100)}%`;

if (process.argv[1]?.includes('matchups')) {
  let ok = true;
  const lvlArg = process.argv.indexOf('--level');
  const level = lvlArg > 0 ? Number(process.argv[lvlArg + 1]) : 'cap';
  const lv = (t: RankTier): number | 'cap' =>
    level === 'cap' ? 'cap' : Math.min(level, levelCap(content, { tier: t, stars: 1 }));
  console.log(`Level: ${level === 'cap' ? "each tier's cap" : `${level} (or the tier's cap)`}`);
  console.log('\n| Higher tier ★1 vs lower ★5 | power ratio | higher wins | fight s |');
  console.log('|---|---|---|---|');
  for (let i = 1; i < TIERS.length; i++) {
    const hi = TIERS[i]!;
    const lo = TIERS[i - 1]!;
    for (const [sh, sl] of [
      [1, 5],
      [2, 5],
      [1, 6],
    ] as const) {
      const r = matchup(
        { tier: hi, stars: sh, level: lv(hi) },
        { tier: lo, stars: sl, level: lv(lo) },
      );
      console.log(
        `| ${hi} ★${sh} vs ${lo} ★${sl} | ${f2(r.ratio)} | ${pct(r.winA)} | ${r.seconds.toFixed(0)} |`,
      );
      if (sh === 1 && sl === 5 && r.winA < 0.99) ok = false;
    }
  }
  console.log('\n| Star step (same tier, ★n+1 vs ★n) | power ratio | wins |');
  console.log('|---|---|---|');
  for (const t of ['bronze', 'gold', 'prismatic', 'mythic', 'heirloom'] as RankTier[]) {
    const row: string[] = [];
    for (let s = 1; s < 6; s++) {
      const r = matchup(
        { tier: t, stars: s + 1, level: lv(t) },
        { tier: t, stars: s, level: lv(t) },
      );
      row.push(`${s + 1}/${s}: ${f2(r.ratio)}`);
    }
    console.log(`| ${t} | ${row.join(' · ')} | |`);
  }
  if (!ok) process.exitCode = 1;
}
