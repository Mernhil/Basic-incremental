import type { Content, SpireConfig } from '../data';
import { buildTeam } from './duel';
import { finishedDifficulty } from './farming';
import { fightBoss, type RaidFight } from './raids';
import { collectModifiers, computeStat, type Modifier } from './modifiers';
import { modeView } from './modes';
import { Decimal } from './num';
import { cloneState, type GameState } from './state';

/**
 * The Spire (DESIGN.md: Gate Heirlooms come from the Spire): a tower of fixed floors on the boss
 * fight core (`fightBoss`, the raids' step, the same maths as the dungeon duel). It has a team of
 * its own (`cards.modes.spire`) and opens once a Nightmare last-floor boss has been beaten. Each
 * floor is harder than the one below; every `ruleEvery`-th floor has a rule (a raid trick that asks
 * for a kind of team, answered by effect words the moveset already has) and every
 * `guardianEvery`-th is a guardian. A floor's first win pays Heirloom Scrolls, a guardian's more;
 * ten scrolls open the Heirloom Gate (heirlooms.ts). All numbers are in `spire.json`.
 */

/** The scope the Spire's modifiers and fights use (like a raid boss's id). */
export const SPIRE_ID = 'spire';

type SpireRule = SpireConfig['rules'][number];

/** A floor with no rule: a trick that does nothing. */
const NO_TRICK: SpireRule['trick'] = {
  kind: 'rage',
  line: '',
  size: 0,
  every: 0,
  answerAt: 0,
  answer: '',
};

const DIFFICULTY_ORDER = ['normal', 'hard', 'nightmare'] as const;

/** The Spire is open once a dungeon's last floor is beaten on the opening difficulty (Nightmare). */
export function spireOpen(state: GameState, content: Content): boolean {
  const need = DIFFICULTY_ORDER.indexOf(content.spire.unlockDifficulty);
  return content.dungeons.some((d) => {
    const done = finishedDifficulty(state, content, d.id);
    return done !== null && DIFFICULTY_ORDER.indexOf(done) >= need;
  });
}

/** One floor as the data describes it (before the modifiers). */
export interface SpireFloor {
  floor: number;
  guardian: boolean;
  rule: SpireRule | null;
  hp: Decimal;
  attack: Decimal;
  intervalSeconds: number;
  /** A foe picture already in the game. */
  art: string;
  scrolls: Decimal;
}

export function isGuardianFloor(config: SpireConfig, floor: number): boolean {
  return floor % config.guardianEvery === 0;
}

/** Heirloom Scrolls the first win of a floor pays. */
export function spireScrollsFor(content: Content, floor: number): Decimal {
  const s = content.spire;
  return isGuardianFloor(s, floor) ? s.scrolls.guardian : s.scrolls.floor;
}

export function spireFloor(content: Content, floor: number): SpireFloor {
  const s = content.spire;
  const guardian = isGuardianFloor(s, floor);
  const ruled = floor % s.ruleEvery === 0;
  const hp = s.base.hp.mul(Decimal.pow(s.growth.hp, floor - 1)).mul(guardian ? s.guardian.hp : 1);
  const attack = s.base.attack
    .mul(Decimal.pow(s.growth.attack, floor - 1))
    .mul(guardian ? s.guardian.attack : 1);
  const art = guardian
    ? s.art.guardians[(floor / s.guardianEvery - 1) % s.art.guardians.length]!
    : s.art.floors[(floor - 1) % s.art.floors.length]!;
  return {
    floor,
    guardian,
    rule: ruled ? s.rules[(floor / s.ruleEvery - 1) % s.rules.length]! : null,
    hp,
    attack,
    intervalSeconds: s.base.intervalSeconds,
    art,
    scrolls: spireScrollsFor(content, floor),
  };
}

/** The modifiers of the Spire team (what `fightSpireFloor` wants). */
export function spireModifiers(state: GameState, content: Content): Modifier[] {
  return collectModifiers(modeView(state, 'spire'), content);
}

/** A floor's HP after the `combat.bossHp` modifiers (scope: `spire`). */
export function spireFloorHp(
  content: Content,
  floor: number,
  modifiers: readonly Modifier[],
): Decimal {
  return Decimal.max(
    computeStat('combat.bossHp', spireFloor(content, floor).hp, modifiers, {
      job: 'fighting',
      dungeon: SPIRE_ID,
    }).value,
    1,
  );
}

/**
 * Fights one floor with the Spire team (`modifiers`: `spireModifiers`); the state is not changed.
 * The same team always gets the same result.
 */
export function fightSpireFloor(
  state: GameState,
  content: Content,
  modifiers: readonly Modifier[],
  floor: number,
): RaidFight | null {
  if (!Number.isInteger(floor) || floor < 1 || floor > content.spire.floors) return null;
  const info = spireFloor(content, floor);
  return fightBoss(modeView(state, 'spire'), content, modifiers, {
    id: SPIRE_ID,
    hp: spireFloorHp(content, floor, modifiers),
    attack: info.attack,
    every: info.intervalSeconds,
    trick: info.rule?.trick ?? NO_TRICK,
    durationSeconds: content.spire.durationSeconds,
    killBonus: 0,
    level: 0,
  });
}

export type SpireFailure = 'unknown' | 'locked' | 'no-team' | 'too-high';

export interface SpireTry {
  floor: number;
  fight: RaidFight;
  /** Heirloom Scrolls this try paid (the first win of the floor). */
  scrolls: Decimal;
}

export type SpireTryResult =
  { ok: true; state: GameState; result: SpireTry } | { ok: false; reason: SpireFailure };

/**
 * Fights a floor: the next one above the best, or any below it again (which pays nothing). A win
 * of the next floor moves the best floor up and pays its Heirloom Scrolls once. A try costs
 * nothing, so a lost floor can be tried again with another team.
 */
export function trySpire(state: GameState, content: Content, floor: number): SpireTryResult {
  if (!Number.isInteger(floor) || floor < 1 || floor > content.spire.floors)
    return { ok: false, reason: 'unknown' };
  if (!spireOpen(state, content)) return { ok: false, reason: 'locked' };
  const view = modeView(state, 'spire');
  const modifiers = collectModifiers(view, content);
  if (!buildTeam(view, content, modifiers, SPIRE_ID).some((c) => c.maxHealth.gt(0)))
    return { ok: false, reason: 'no-team' };
  if (floor > state.spire.best + 1) return { ok: false, reason: 'too-high' };
  const fight = fightSpireFloor(state, content, modifiers, floor)!;
  const next = cloneState(state);
  let scrolls = new Decimal(0);
  if (fight.killed && floor > next.spire.best) {
    next.spire.best = floor;
    scrolls = spireScrollsFor(content, floor);
    next.resources['heirloom_scroll'] = (next.resources['heirloom_scroll'] ?? new Decimal(0)).add(
      scrolls,
    );
  }
  return { ok: true, state: next, result: { floor, fight, scrolls } };
}
