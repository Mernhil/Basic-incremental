/**
 * `npx tsx scripts/sim/recommended.ts`: the recommended power (DESIGN.md Pacing in days, with
 * walls) of the first floor, the mini-boss floors and the boss of every dungeon on every
 * difficulty, and how far each stage stands above the one before (the walls).
 */
import { loadContent } from '../../src/data';
import { stageRecommendedPower } from '../../src/game';

const content = loadContent();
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
const diffs = process.argv.includes('--all')
  ? (['normal', 'hard', 'nightmare'] as const)
  : (['normal'] as const);
console.log(
  '| dungeon | difficulty | floor 1 | every 10th and last (x jump over the floor before) |',
);
console.log('|---|---|---|---|');
for (const d of [content.tutorialArea!, ...content.dungeons]) {
  for (const diff of diffs) {
    const rec = (f: number): number => stageRecommendedPower(content, d.id, diff, f)!;
    const walls: string[] = [];
    for (let f = 2; f <= d.floors; f++) {
      const jump = rec(f) / rec(f - 1);
      if (jump >= 1.5) walls.push(`${f}: ${short(rec(f))} (x${jump.toFixed(1)})`);
    }
    console.log(`| ${d.id} | ${diff} | ${short(rec(1))} | ${walls.join('; ')} |`);
  }
}
