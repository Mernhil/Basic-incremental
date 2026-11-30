import type { Content } from '../data';
import { teamPower } from './arena';
import { buildTeam } from './duel';
import { stageAt } from './combat';
import { collectModifiers, type Modifier } from './modifiers';
import { Decimal } from './num';
import type { Difficulty, GameState } from './state';

/**
 * Recommended power (DESIGN.md Pacing in days, with walls). The game has one power formula, the
 * arena's `teamPower`: the square root of a team's damage per second times its health. A stage has
 * the same number from its side: the square root of its HP times the damage per second it deals
 * (its attacks spread over their rhythm, light hits and slams together), or what the Challenge's
 * timer asks of the damage when that is more, times `combat.json` `fight.power.factor`. A team of that power just wins the stage; below it the team
 * mostly loses, above it it wins.
 */

/** A stage's average damage per second to the team: its attack spread over the boss pattern. */
function stageDps(content: Content, attack: Decimal, intervalSeconds: number): Decimal {
  const pattern = content.combat.bossPattern;
  const perCycle = (pattern.attacksPerCycle - 1) * pattern.lightMultiplier + pattern.slamMultiplier;
  return attack.mul(perCycle / pattern.attacksPerCycle).div(intervalSeconds);
}

/**
 * The power a team needs for a floor of a dungeon on a difficulty (the floor is held to the
 * dungeon's own range); null for something that is not a dungeon.
 */
export function stageRecommendedPower(
  content: Content,
  dungeonId: string,
  difficulty: Difficulty,
  floor: number,
): number | null {
  const dungeon = content.dungeonById.get(dungeonId);
  if (!dungeon) return null;
  const stage = stageAt(content, dungeon, difficulty, floor);
  const dps = stageDps(content, stage.attack, stage.intervalSeconds);
  const { factor, teamSeconds } = content.combat.fight.power;
  // what the team's health asks of it, and what the Challenge's timer asks of its damage
  const holds = stage.hp.mul(dps).sqrt();
  const kills = stage.hp
    .div(content.combat.challenge.timerSeconds[stage.kind])
    .mul(Math.sqrt(teamSeconds));
  return Decimal.max(holds.mul(factor[stage.kind]), kills).toNumber();
}

/** The fighting team's power against a dungeon (its elements count): the arena's formula. */
export function loadoutPower(
  state: GameState,
  content: Content,
  dungeonId: string | null = state.activeDungeonId,
  modifiers: readonly Modifier[] = collectModifiers(state, content),
): number {
  const team = buildTeam(state, content, modifiers, dungeonId);
  return team.some((c) => c.maxHealth.gt(0)) ? teamPower(team) : 0;
}

/** How a team stands against a stage: `below` (mostly loses), `near` (close and long), `above`. */
export type PowerStanding = 'below' | 'near' | 'above';

/** The standing of a team's power against a recommended power (`fight.power` bounds). */
export function powerStanding(
  power: number,
  recommended: number,
  bounds: { below: number; above: number } = { below: 0.7, above: 1.3 },
): PowerStanding {
  if (!(recommended > 0)) return 'above';
  const ratio = power / recommended;
  if (ratio < bounds.below) return 'below';
  return ratio >= bounds.above ? 'above' : 'near';
}

/** What the stage panel and the fight header show: the stage's recommended power, the team's, and how they stand. */
export interface StagePower {
  recommended: number;
  team: number;
  standing: PowerStanding;
}

/** The recommended power of a floor, the fighting team's power against it, and the standing. */
export function stagePower(
  state: GameState,
  content: Content,
  dungeonId: string,
  difficulty: Difficulty,
  floor: number,
  modifiers: readonly Modifier[] = collectModifiers(state, content),
): StagePower | null {
  const recommended = stageRecommendedPower(content, dungeonId, difficulty, floor);
  if (recommended === null) return null;
  const team = loadoutPower(state, content, dungeonId, modifiers);
  return {
    recommended,
    team,
    standing: powerStanding(team, recommended, content.combat.fight.power),
  };
}
