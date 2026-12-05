/**
 * `npx tsx scripts/sim/release.ts [--days 28] [--seeds 5] [--seed 1]`: the release sim's table.
 * Plays the logins profile (a new game, the starter by seed, as `npm run sim` does) once per seed
 * in child processes and prints, per seed: the day of each wall (the pacing milestones), the day
 * the Spire opened, its best floor and the day of each Gate Heirloom, the day of each worker
 * Heirloom (gem mastery) and the Summon pulls made on days 1, 7, 14 and the last day. The state is
 * read once an hour, so a day is good to an hour.
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { loadContent } from '../../src/data';
import { FOCUS_PORTAL_ID, spireOpen, type GameState } from '../../src/game';
import { MILESTONES, runSim } from './sim';

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : Number(process.argv[i + 1] ?? fallback);
}

const days = arg('days', 28);
const seeds = Math.floor(arg('seeds', 5));
const firstSeed = arg('seed', 1);
const worker = process.argv.includes('--worker');
const STARTERS = ['geodefall', 'emberbrand', 'tidecaller'];
const DAY = 86400;

interface SeedReport {
  seed: number;
  /** Milestone id -> sim seconds, or null. */
  hits: Record<string, number | null>;
  spireOpenAt: number | null;
  spireBest: number;
  /** Sim seconds of each Heirloom Gate pull (a Gate Heirloom or a star). */
  gateAt: number[];
  /** [card id, sim seconds] of each worker Heirloom paid by gem mastery. */
  workerAt: Array<[string, number]>;
  /** Summon pulls made so far at the end of each day (index 0 = day 1). */
  pullsByDay: number[];
  /** Gem id -> lifetime harvest at the end of each day (index 0 = day 1). */
  gemsByDay: Record<string, number[]>;
}

function runOne(seed: number): SeedReport {
  const content = loadContent();
  const summonPortals = content.allPortals
    .filter((p) => p.cost.resource === 'summon_scroll')
    .map((p) => p.id);
  const pullsOf = (state: GameState): number =>
    [...new Set([...summonPortals, FOCUS_PORTAL_ID])].reduce(
      (a, id) => a + (state.portals[id]?.pulls ?? 0),
      0,
    );
  const report: SeedReport = {
    seed,
    hits: {},
    spireOpenAt: null,
    spireBest: 0,
    gateAt: [],
    workerAt: [],
    pullsByDay: [],
    gemsByDay: {},
  };
  const paid = new Set<string>();
  const result = runSim(content, {
    hours: days * 24,
    seed,
    stepSeconds: 5,
    profile: 'logins',
    newGame: true,
    starter: STARTERS[(seed - 1) % STARTERS.length]!,
    probeSeconds: 3600,
    probe: (state, t) => {
      if (report.spireOpenAt === null && spireOpen(state, content)) report.spireOpenAt = t;
      while (report.gateAt.length < state.heirlooms.pulls) report.gateAt.push(t);
      for (const gem of state.mastery.heirloomsPaid) {
        if (paid.has(gem)) continue;
        paid.add(gem);
        report.workerAt.push([content.progression.gemMastery.gems[gem]?.heirloom ?? gem, t]);
      }
      const day = Math.round(t / DAY);
      if (Math.abs(t - day * DAY) < 1800 && day >= 1 && report.pullsByDay.length < day) {
        report.pullsByDay[day - 1] = pullsOf(state);
        for (const [gem, total] of Object.entries(state.mastery.harvested)) {
          (report.gemsByDay[gem] ??= [])[day - 1] = total.toNumber();
        }
      }
    },
  });
  report.hits = result.hits;
  report.spireBest = result.state.spire.best;
  while (report.gateAt.length < result.state.heirlooms.pulls) report.gateAt.push(days * DAY);
  report.pullsByDay[days - 1] = pullsOf(result.state);
  return report;
}

function runChild(seed: number): Promise<SeedReport> {
  return new Promise((resolve, reject) => {
    const args = [
      ...process.execArgv,
      process.argv[1]!,
      '--worker',
      '--seed',
      String(seed),
      '--days',
      String(days),
    ];
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    child.stdout.on('data', (d: Buffer) => (out += d.toString()));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`seed ${seed} exited with ${code}`));
      resolve(JSON.parse(out.trim().split('\n').pop() ?? '') as SeedReport);
    });
  });
}

const dayOf = (seconds: number | null | undefined): string =>
  seconds === null || seconds === undefined ? '-' : (seconds / DAY).toFixed(1);

async function main(): Promise<void> {
  if (worker) {
    console.log(JSON.stringify(runOne(firstSeed)));
    return;
  }
  const started = Date.now();
  const seedList = Array.from({ length: seeds }, (_, i) => firstSeed + i);
  const queue = [...seedList];
  const reports: SeedReport[] = [];
  await Promise.all(
    Array.from({ length: Math.min(availableParallelism(), seeds) }, async () => {
      for (let seed = queue.shift(); seed !== undefined; seed = queue.shift()) {
        reports.push(await runChild(seed));
      }
    }),
  );
  reports.sort((a, b) => a.seed - b.seed);
  const head = `| | target (day) | ${reports.map((r) => `seed ${r.seed}`).join(' | ')} |`;
  const rule = `|---|---|${reports.map(() => '---').join('|')}|`;
  const row = (label: string, target: string, cell: (r: SeedReport) => string): string =>
    `| ${label} | ${target} | ${reports.map(cell).join(' | ')} |`;
  const lines = [head, rule];
  for (const m of MILESTONES) {
    const target =
      m.toHours === undefined
        ? (m.targetHours / 24).toFixed(2)
        : `${(m.targetHours / 24).toFixed(2)}-${(m.toHours / 24).toFixed(2)}`;
    lines.push(row(m.label, target, (r) => dayOf(r.hits[m.id])));
  }
  lines.push(row('Spire opens', '', (r) => dayOf(r.spireOpenAt)));
  lines.push(row('Spire best floor', '', (r) => String(r.spireBest)));
  lines.push(row('First Gate Heirloom', '10-12', (r) => dayOf(r.gateAt[0])));
  lines.push(row('Gate pulls (days)', '', (r) => r.gateAt.map(dayOf).join(', ') || '-'));
  const most = Math.max(...reports.map((r) => r.workerAt.length), 1);
  for (let i = 0; i < most; i++) {
    lines.push(
      row(`Worker Heirloom ${i + 1}`, i === 0 ? '6-8' : '+4-5', (r) => {
        const w = r.workerAt[i];
        return w ? `${dayOf(w[1])} ${w[0]}` : '-';
      }),
    );
  }
  for (const d of new Set([1, 7, 14, days])) {
    if (d > days) continue;
    lines.push(
      row(`Summon pulls on day ${d}`, '', (r) =>
        String((r.pullsByDay[d - 1] ?? 0) - (d > 1 ? (r.pullsByDay[d - 2] ?? 0) : 0)),
      ),
    );
  }
  lines.push(row('Summon pulls, all days', '', (r) => String(r.pullsByDay[days - 1] ?? 0)));
  console.log(lines.join('\n'));
  if (process.argv.includes('--gems')) {
    // Each gem's lifetime harvest by day, the median of the seeds (lowest-highest): what the
    // mastery ladders (`progression.json` `gemMastery`) are set from.
    const gems = [...new Set(reports.flatMap((r) => Object.keys(r.gemsByDay)))];
    console.log(`\n| day | ${gems.join(' | ')} |\n|---|${gems.map(() => '---').join('|')}|`);
    for (let d = 1; d <= days; d++) {
      const cells = gems.map((g) => {
        const values = reports.map((r) => r.gemsByDay[g]?.[d - 1] ?? 0).sort((a, b) => a - b);
        return `${values[Math.floor(values.length / 2)]!.toExponential(2)} (${values[0]!.toExponential(1)}-${values[values.length - 1]!.toExponential(1)})`;
      });
      console.log(`| ${d} | ${cells.join(' | ')} |`);
    }
  }
  console.log(
    `\n(${days} days, logins profile, seeds ${seedList.join(', ')}, in ${((Date.now() - started) / 1000).toFixed(0)} s)`,
  );
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
