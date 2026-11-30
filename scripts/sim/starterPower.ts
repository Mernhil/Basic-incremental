/**
 * `npx tsx scripts/sim/starterPower.ts [starter]`: the power (DESIGN.md Pacing in days, with walls) of
 * the tutorial team (the starter weapon and three Wood cards at Lv 20) with the starter at each
 * seal (`starters.json`): its Lv 1, half-level and cap. The starter's seals are the backbone of the
 * early game: a seal breaks with the Cores of one dungeon and lifts the team a tier.
 */
import { loadContent } from '../../src/data';
import {
  buildTeam,
  claimStarter,
  collectModifiers,
  createNewGame,
  levelCap,
  loadoutPower,
  strengthTier,
} from '../../src/game';

const content = loadContent();
const starter = process.argv[2] ?? 'geodefall';
const short = (n: number): string =>
  n >= 1e9
    ? `${(n / 1e9).toFixed(1)}B`
    : n >= 1e6
      ? `${(n / 1e6).toFixed(1)}M`
      : n >= 1e3
        ? `${(n / 1e3).toFixed(1)}k`
        : n.toFixed(1);
console.log('| seals broken | fights as | Lv 1 | half level | cap |');
console.log('|---|---|---|---|---|');
for (let seal = 1; seal <= content.starters.seals.length + 1; seal++) {
  const row: string[] = [];
  let tier = '';
  for (const where of ['one', 'half', 'cap'] as const) {
    let s = createNewGame(content);
    const p = claimStarter(s, content, starter);
    if (p.ok) s = p.state;
    const o = s.cards.owned[starter]!;
    o.seal = seal > content.starters.seals.length ? undefined : seal;
    tier = strengthTier(content, o);
    const cap = levelCap(content, { tier: tier as never, stars: 1 });
    o.level = where === 'one' ? 1 : where === 'half' ? Math.floor(cap / 2) : cap;
    for (const id of Object.keys(s.cards.owned)) {
      if (id !== starter) s.cards.owned[id]!.level = 20;
    }
    row.push(short(loadoutPower(s, content, 'mossy_cellar', collectModifiers(s, content))));
  }
  console.log(`| ${seal - 1} | ${tier} | ${row.join(' | ')} |`);
}
void buildTeam;
