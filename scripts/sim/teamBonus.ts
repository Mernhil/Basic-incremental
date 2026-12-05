/**
 * `npx tsx scripts/sim/teamBonus.ts [--tier mythic] [--stars 3]`: what the team bonuses are worth. A four-card team of one
 * element (or of one weapon type, one direction or one faction) fights the very same cards with the team bonuses stripped (`team:*` modifiers) through
 * `duelTeams`: the power gain, the win rate and the fight length. A bonus should make the team win more, not turn a close
 * fight into a rout (DESIGN.md Open questions, team bonuses).
 */
import { loadContent } from '../../src/data';
import type { RankTier } from '../../src/data';
import {
  buildTeam,
  cardFaction,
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
function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : (process.argv[i + 1] ?? fallback);
}
const tier = arg('tier', 'mythic') as RankTier;
const stars = Number(arg('stars', '3'));

function side(ids: string[], strip: boolean) {
  const state: GameState = createNewGame(content);
  state.cards.owned = {};
  for (const id of ids) {
    const o = newOwnedCard(tier);
    o.stars = stars;
    o.level = levelCap(content, { tier, stars });
    o.skillOpen = true;
    state.cards.owned[id] = o;
  }
  state.cards.loadouts.fighting.slots =
    ids as unknown as typeof state.cards.loadouts.fighting.slots;
  let mods = collectModifiers(state, content);
  if (strip) mods = mods.filter((m) => !String(m.source?.id ?? '').startsWith('team:'));
  return { team: buildTeam(state, content, mods, 'arena'), modifiers: mods };
}

const fighters = content.cards.filter(
  (c) => c.job === 'fighting' && cardTier(content, c.id) === tier,
);
function groups(key: (c: (typeof fighters)[number]) => string | undefined) {
  const out = new Map<string, string[]>();
  for (const c of fighters) {
    const k = key(c);
    if (k) out.set(k, [...(out.get(k) ?? []), c.id]);
  }
  return out;
}
console.log(
  `Tier ${tier} ★${stars} at its level cap; a team with its bonuses against the same cards without them.\n`,
);
console.log('| Team | size | power gain | wins | health left (with) | health left (without) |');
console.log('|---|---|---|---|---|---|');
type Key = (c: (typeof fighters)[number]) => string | undefined;
const KEYS: [string, Key][] = [
  ['element', (c) => (c as { element?: string }).element],
  ['weapon', (c) => (c.item as { kind?: string }).kind],
  ['direction', (c) => (c as { direction?: string }).direction],
  ['faction', (c) => cardFaction(content, c.id) ?? undefined],
];
for (const [label, key] of KEYS) {
  const g = groups(key);
  for (const [k, ids] of g) {
    if (ids.length < 4) continue;
    for (const n of [2, 3, 4]) {
      const pick = ids.slice(0, n);
      while (pick.length < 4)
        pick.push(fighters.find((f) => !pick.includes(f.id) && key(f) !== k)!.id);
      const a = side(pick, false);
      const b = side(pick, true);
      const f = duelTeams(content, a, b);
      const r = duelTeams(content, b, a);
      const wins = ((f.won ? 1 : 0) + (r.won ? 0 : 1)) / 2;
      console.log(
        `| ${label} ${k} x${n} | ${n} | ${(teamPower(a.team) / teamPower(b.team)).toFixed(2)} | ${Math.round(wins * 100)}% | ${Math.round(((f.youHealth + r.rivalHealth) / 2) * 100)}% | ${Math.round(((f.rivalHealth + r.youHealth) / 2) * 100)}% |`,
      );
    }
  }
}
