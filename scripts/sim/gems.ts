/**
 * `npx tsx scripts/sim/gems.ts [--days 28] [--seed 1] [--every 24]`: one logins run (DESIGN.md
 * Pacing in days), then every `--every` hours each gem's lifetime harvest and mastery tier, and
 * the worker Heirlooms its top tier paid (DESIGN.md: worker Heirlooms are earned by gem mastery).
 * It is the tool to set `progression.json` `gemMastery` thresholds from: a gem's total by day.
 */
import { loadContent } from '../../src/data';
import { formatShort } from '../../src/game';
import { runSim } from './sim';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : (process.argv[i + 1] ?? fallback);
}

const content = loadContent();
const days = Number(arg('days', '28'));
const every = Number(arg('every', '24'));
const gems = content.resources.filter((r) => r.kind === 'tree_gem' || r.kind === 'mine_gem');
const lines: string[] = [`| day | ${gems.map((g) => g.id).join(' | ')} | worker Heirlooms |`];
lines.push(`|---|${gems.map(() => '---').join('|')}|---|`);
const owned = (state: { cards: { owned: Record<string, unknown> } }, ids: string[]): string[] =>
  ids.filter((id) => state.cards.owned[id]);
const workers = content.cards.filter((c) => c.heirloom && !c.shop && c.job !== 'fighting');
runSim(content, {
  hours: days * 24,
  seed: Number(arg('seed', '1')),
  stepSeconds: 5,
  lateStepSeconds: 60,
  profile: 'logins',
  newGame: true,
  starter: 'geodefall',
  probeSeconds: every * 3600,
  probe: (state, t) => {
    const cells = gems.map((g) => {
      const total = state.mastery.harvested[g.id];
      return `${total ? formatShort(total) : '0'} (t${state.mastery.gemTiers[g.id] ?? 0})`;
    });
    lines.push(
      `| ${(t / 86400).toFixed(1)} | ${cells.join(' | ')} | ${owned(
        state,
        workers.map((c) => c.id),
      ).join(', ')} |`,
    );
  },
});
console.log(lines.join('\n'));
