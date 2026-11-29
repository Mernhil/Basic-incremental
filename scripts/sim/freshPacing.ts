/**
 * `npx tsx scripts/sim/freshPacing.ts [hours] [seeds]`: new-game runs (the tutorial area, one
 * starter) and the median time to each milestone, to check that a change to card power does not
 * skip the early game (DESIGN.md Pacing). Times in minutes; "-" when not reached.
 */
import { loadContent } from '../../src/data';
import { runSim } from './sim';

const hours = Number(process.argv[2] ?? 8);
const seeds = Number(process.argv[3] ?? 3);
const content = loadContent();
const runs = Array.from({ length: seeds }, (_, i) =>
  runSim(content, { hours, seed: i + 1, stepSeconds: 10, newGame: true, starter: 'geodefall' }),
);
const keys = Object.keys(runs[0]!.hits);
const median = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
console.log('| Milestone | median min | reached |');
console.log('|---|---|---|');
for (const k of keys) {
  const t = runs.map((r) => r.hits[k]).filter((v): v is number => typeof v === 'number');
  console.log(
    `| ${k} | ${t.length >= seeds / 2 ? (median(t) / 60).toFixed(0) : '-'} | ${t.length}/${seeds} |`,
  );
}
const dps = runs.map((r) => r.dpsSamples.map(([, d]) => d));
console.log('dps/15min seed1:', dps[0]!.map((d) => d.toExponential(1)).join(' '));
