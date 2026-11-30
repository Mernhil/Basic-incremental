/**
 * `npx tsx scripts/sim/powerLadder.ts`: the power (DESIGN.md Pacing in days, with walls; the arena's
 * square root of damage per second times health) of a four-card team of one tier (greatsword,
 * sword, bow and staff kits) at Lv 1 and at the tier's cap, 1 and 5 stars: the range a player's
 * team can stand in, to set the recommended power of the dungeons against.
 */
import { loadContent } from '../../src/data';
import type { RankTier } from '../../src/data';
import {
  buildTeam,
  cardTier,
  collectModifiers,
  createNewGame,
  levelCap,
  newOwnedCard,
  teamPower,
  type GameState,
} from '../../src/game';

const content = loadContent();
const KITS = ['greatsword', 'sword', 'bow', 'staff'] as const;
const TIERS: RankTier[] = ['wood', 'bronze', 'silver', 'gold', 'prismatic', 'mythic', 'heirloom'];
const short = (n: number): string =>
  n >= 1e12
    ? `${(n / 1e12).toFixed(1)}T`
    : n >= 1e9
      ? `${(n / 1e9).toFixed(1)}B`
      : n >= 1e6
        ? `${(n / 1e6).toFixed(1)}M`
        : n >= 1e3
          ? `${(n / 1e3).toFixed(1)}k`
          : n.toFixed(1);

function power(tier: RankTier, stars: number, level: number | 'cap', dungeon: string): number {
  const state: GameState = createNewGame(content);
  state.cards.owned = {};
  const slots: Array<string | null> = [null, null, null, null];
  KITS.forEach((kit, i) => {
    const ids = content.cards
      .filter(
        (c) => c.job === 'fighting' && c.item.kind === kit && cardTier(content, c.id) === tier,
      )
      .map((c) => c.id);
    const id = ids[0]!;
    const o = newOwnedCard(tier);
    o.stars = stars;
    o.level =
      level === 'cap'
        ? levelCap(content, { tier, stars })
        : Math.min(level, levelCap(content, { tier, stars }));
    o.skillOpen = true;
    state.cards.owned[id] = o;
    slots[i === 0 ? 1 : i === 1 ? 2 : i === 2 ? 0 : 3] = id;
  });
  state.cards.loadouts.fighting.slots = slots as typeof state.cards.loadouts.fighting.slots;
  const mods = collectModifiers(state, content);
  return teamPower(buildTeam(state, content, mods, dungeon));
}

console.log('| tier | Lv1 ★1 | Lv cap/2 ★1 | cap ★1 | cap ★3 | cap ★5 | cap ★6 |');
console.log('|---|---|---|---|---|---|---|');
for (const tier of TIERS) {
  const cap = levelCap(content, { tier, stars: 1 });
  console.log(
    `| ${tier} (cap ${cap}) | ${short(power(tier, 1, 1, 'mossy_cellar'))} | ${short(power(tier, 1, Math.floor(cap / 2), 'mossy_cellar'))} | ${short(power(tier, 1, 'cap', 'mossy_cellar'))} | ${short(power(tier, 3, 'cap', 'mossy_cellar'))} | ${short(power(tier, 5, 'cap', 'mossy_cellar'))} | ${short(power(tier, 6, 'cap', 'mossy_cellar'))} |`,
  );
}
