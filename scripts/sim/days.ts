/**
 * `npx tsx scripts/sim/days.ts [--days 6] [--seed 1] [--starter geodefall] [--old] [--every 6]`: one
 * new-game run of the logins profile (DESIGN.md Pacing in days, with walls: a few short sessions a
 * day, the game closed in between): every milestone, then every `--every` hours the best Normal
 * floor of each dungeon, the team's power and what the next Challenge asks (recommended power).
 * `--old` plays a save with no tutorial area. `--to file` writes where the run stopped and
 * `--from file` carries on from it (`--days` is then the end, from the start), so that a long
 * run is done in pieces of a few minutes.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { loadContent } from '../../src/data';
import {
  deserializeState,
  floorPosition,
  loadoutPower,
  serializeState,
  stageRecommendedPower,
} from '../../src/game';
import { formatTable, runSim } from './sim';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : (process.argv[i + 1] ?? fallback);
}

const content = loadContent();
const days = Number(arg('days', '6'));
const seed = Number(arg('seed', '1'));
const every = Number(arg('every', '6'));
const lines: string[] = [
  '| day | fighting | best floors (of floors) | team power | next asks | pulls | cards by tier (w/b/s/g/p/m) |',
  '|---|---|---|---|---|---|---|',
];
const short = (n: number): string =>
  n >= 1e9
    ? `${(n / 1e9).toFixed(1)}B`
    : n >= 1e6
      ? `${(n / 1e6).toFixed(1)}M`
      : n >= 1e3
        ? `${(n / 1e3).toFixed(1)}k`
        : n.toFixed(0);
const fromFile = arg('from', '');
const toFile = arg('to', '');
const resume = fromFile
  ? (() => {
      const saved = JSON.parse(readFileSync(fromFile, 'utf8')) as {
        save: ReturnType<typeof serializeState>;
        t: number;
        hits: Record<string, number | null>;
        log: NonNullable<Parameters<typeof runSim>[1]['resume']>['log'];
      };
      return {
        state: deserializeState(saved.save, content),
        t: saved.t,
        hits: saved.hits,
        log: saved.log,
      };
    })()
  : undefined;
const result = runSim(content, {
  ...(resume ? { resume } : {}),
  hours: days * 24,
  seed,
  stepSeconds: 5,
  lateStepSeconds: Number(arg('late', '60')),
  profile: 'logins',
  newGame: !process.argv.includes('--old'),
  starter: arg('starter', 'geodefall'),
  probeSeconds: every * 3600,
  probe: (state, t) => {
    const all = [content.tutorialArea!, ...content.dungeons];
    const best = all
      .map((d) => `${d.id.slice(0, 4)} ${floorPosition(state, d, 'normal').best}/${d.floors}`)
      .join(' ');
    const id = state.activeDungeonId;
    const d = id ? content.dungeonById.get(id) : undefined;
    const pos = d ? floorPosition(state, d) : null;
    const next =
      d && pos?.challengeFloor
        ? stageRecommendedPower(content, d.id, pos.difficulty, pos.challengeFloor)
        : null;
    const tiers = ['wood', 'bronze', 'silver', 'gold', 'prismatic', 'mythic'].map(
      (x) => Object.values(state.cards.owned).filter((c) => c.tier === x).length,
    );
    const pulls = state.portals['card_portal']?.pulls ?? 0;
    lines.push(
      `| ${(t / 86400).toFixed(2)} | ${id ?? '-'} ${pos?.difficulty ?? ''} ${pos?.floor ?? ''} | ${best} | ${id ? short(loadoutPower(state, content, id)) : '-'} | ${next === null ? '-' : short(next)} | ${pulls} | ${tiers.join('/')} |`,
    );
  },
});
if (toFile) {
  if (!existsSync(dirname(toFile))) mkdirSync(dirname(toFile), { recursive: true });
  writeFileSync(
    toFile,
    JSON.stringify({
      save: serializeState(result.state),
      t: result.simSeconds,
      hits: result.hits,
      log: result.log,
    }),
  );
}
console.log(formatTable(result));
console.log(lines.join('\n'));
console.log(`tutorial: ${JSON.stringify(result.log.tutorial)}`);
