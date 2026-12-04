/**
 * `npx tsx scripts/sim/spirePace.ts [days] [seed] [profile]`: plays the balance sim (a new game,
 * one starter, the `logins` profile by default) and at the end of every day climbs the Spire with
 * that day's fighting team as the Spire team. Prints, for each day, whether the Spire is open, the
 * best floor reached, the Heirloom Scrolls the Spire has paid so far and the other scroll sources
 * the sim's own game paid, and so the day of the first Gate Heirloom (10 scrolls).
 * The sim's own game never climbs the Spire (it only reads its states), so the Gate scrolls it
 * spends are the other sources' alone.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadContent } from '../../src/data';
import {
  Decimal,
  cloneState,
  createSaveText,
  readSave,
  spireFloor,
  spireOpen,
  trySpire,
  type GameState,
} from '../../src/game';
import { runSim, type SimProfile } from './sim';

const days = Number(process.argv[2] ?? 16);
const seed = Number(process.argv[3] ?? 1);
const profile = (process.argv[4] ?? 'logins') as SimProfile;
const content = loadContent();

// The day states are kept in the temp folder: the sim takes minutes, the Spire climb seconds, so a
// change to spire.json is tried again on the same days. Delete the folder (or pass a new seed) to
// play the sim again. The states are made with the game as it was when they were written.
const cache = join(tmpdir(), 'bi-spire-days', `seed${seed}-${profile}-${days}`);
const dayStates: GameState[] = [];
if (existsSync(join(cache, `day${days}.save`))) {
  for (let d = 1; d <= days; d++)
    dayStates.push(readSave(readFileSync(join(cache, `day${d}.save`), 'utf8'), content).state);
} else {
  runSim(content, {
    hours: days * 24,
    seed,
    profile,
    newGame: true,
    starter: 'geodefall',
    stepSeconds: 10,
    probeSeconds: 3600,
    probe: (state, t) => {
      if (Math.round(t / 3600) % 24 === 0 && t > 0) dayStates.push(cloneState(state));
    },
  });
  mkdirSync(cache, { recursive: true });
  dayStates.forEach((st, i) => {
    // the sim's clock is not a calendar day
    const copy = cloneState(st);
    copy.summon.dailyClaimedDay = null;
    writeFileSync(join(cache, `day${i + 1}.save`), createSaveText(copy, 0));
  });
}

let best = 0;
let spireScrolls = 0;
let firstOpen: number | null = null;
let firstGate: number | null = null;
console.log('| day | open | floor | Spire scrolls | other scrolls held+spent | Heirlooms owned |');
console.log('|---|---|---|---|---|---|');
dayStates.forEach((day, i) => {
  const state = cloneState(day);
  state.cards.modes.spire = { slots: [...state.cards.loadouts.fighting.slots] };
  state.spire.best = best;
  const open = spireOpen(state, content);
  if (open) {
    firstOpen ??= i + 1;
    for (;;) {
      const r = trySpire(state, content, state.spire.best + 1);
      if (!r.ok || !r.result.fight.killed) break;
      state.spire = r.state.spire;
      spireScrolls += r.result.scrolls.toNumber();
      if (state.spire.best >= content.spire.floors) break;
    }
    best = state.spire.best;
  }
  const held = (day.resources['heirloom_scroll'] ?? new Decimal(0)).toNumber();
  const owned = Object.values(day.cards.owned).filter((c) => c.tier === 'heirloom').length;
  const gatePulls = day.heirlooms.pulls;
  const other = held + gatePulls * 10;
  if (firstGate === null && spireScrolls + other >= 10) firstGate = i + 1;
  console.log(
    `| ${i + 1} | ${open ? 'yes' : 'no'} | ${best} | ${spireScrolls} | ${other.toFixed(1)} | ${owned} |`,
  );
});
console.log(
  `Spire first open on day ${firstOpen ?? '-'}; first Heirloom (10 scrolls, Spire + other) on day ${firstGate ?? '-'}.`,
);
const next = Math.min(best + 1, content.spire.floors);
console.log(
  `next floor ${next}: ${spireFloor(content, next).guardian ? 'guardian' : (spireFloor(content, next).rule?.name ?? 'plain')}`,
);
