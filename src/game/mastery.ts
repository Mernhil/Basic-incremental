import { MAX_STARS } from '../data/schemas';
import { METALS, type Content, type MasteryBonus, type Metal, type ModifierScope } from '../data';
import type { Modifier } from './modifiers';
import { Decimal } from './num';
import type { TickReport, TierUp } from './report';
import { newOwnedCard, type GameState } from './state';

/**
 * Mastery (DESIGN.md §4, §6). Gem mastery (E2): each production gem's lifetime total harvested gives
 * a tier on the metal ladder. Special dungeons (the Glimmer Trial) take a medal tier from their best
 * score. Both are kept through prestige, and each tier adds the bonuses in progression.json through
 * the modifier pipeline (source kind `mastery`). Dungeons have stage stars instead of medals
 * (stageStars.ts).
 *
 * The tiers that give bonuses are the settled ones in `state.mastery`; `settleMastery` brings
 * them up to date on the 1 s play-time grid (tick.ts).
 */

/** Highest tier: prismatic. */
export const MAX_MASTERY_TIER = METALS.length - 1;

/** The metal of a tier, capped at prismatic. */
export function metalOf(tier: number): Metal {
  return METALS[Math.max(0, Math.min(MAX_MASTERY_TIER, Math.floor(tier)))]!;
}

/** Tiers whose threshold `value` reached (0 .. the number of thresholds). */
export function tierFor(
  thresholds: readonly (Decimal | number)[],
  value: Decimal | number,
): number {
  const v = new Decimal(value);
  let tier = 0;
  for (const t of thresholds) if (v.gte(t)) tier++;
  return tier;
}

/** A mastery tier ready to show: the medal / coin metal and the bar toward the next tier. */
export interface MasteryInfo<T> {
  /** Settled tier, 0 (stone) .. 4 (prismatic) and, for a gem, on up to the last threshold. */
  tier: number;
  metal: Metal;
  /** Where the bar stands toward the next tier, 0..1 (1 at prismatic). Linear from the
   *  current tier's threshold to the next one. */
  progress: number;
  /** Threshold of the next tier, or null at prismatic. */
  nextThreshold: T | null;
}

function info<T extends Decimal | number>(
  thresholds: readonly T[],
  tier: number,
  value: Decimal | number,
): MasteryInfo<T> {
  const next = thresholds[tier] ?? null;
  if (next === null) return { tier, metal: metalOf(tier), progress: 1, nextThreshold: null };
  const prev = new Decimal(tier > 0 ? thresholds[tier - 1]! : 0);
  const span = new Decimal(next).sub(prev);
  const done = new Decimal(value).sub(prev);
  const progress = span.lte(0) ? 1 : Math.min(1, Math.max(0, done.div(span).toNumber()));
  return { tier, metal: metalOf(tier), progress, nextThreshold: next };
}

/** True for tree and mine gems (the resources that have a mastery). */
export function isProductionGem(content: Content, resourceId: string): boolean {
  const kind = content.resourceById.get(resourceId)?.kind;
  return kind === 'tree_gem' || kind === 'mine_gem';
}

/** A gem's ladder: its own in `gemMastery.gems`, else the shared one. The last is the top tier. */
export function gemThresholds(content: Content, gemId: string): readonly Decimal[] {
  const m = content.progression.gemMastery;
  return m.gems[gemId]?.thresholds ?? m.thresholds;
}

/** The worker Heirloom the top tier of a gem pays (a card id), or null. */
export function gemHeirloom(content: Content, gemId: string): string | null {
  return content.progression.gemMastery.gems[gemId]?.heirloom ?? null;
}

/** The worker Heirloom a gem's mastery pays, as the mastery panel shows it. */
export interface GemReward {
  cardId: string;
  /** The top tier paid it. */
  earned: boolean;
  /** How far the lifetime total is to the top tier, 0..1 (1 once earned). Linear from 0. */
  progress: number;
  /** The total at the top tier. */
  threshold: Decimal;
}

export interface GemMasteryInfo extends MasteryInfo<Decimal> {
  /** Lifetime total harvested. */
  total: Decimal;
  /** The worker Heirloom the top tier pays, or null for a gem that pays none. */
  reward: GemReward | null;
}

/** A production gem's mastery (coin metal and bar). Unknown ids read as stone with nothing. */
export function gemMastery(state: GameState, content: Content, gemId: string): GemMasteryInfo {
  const total = state.mastery.harvested[gemId] ?? new Decimal(0);
  const tier = state.mastery.gemTiers[gemId] ?? 0;
  const thresholds = gemThresholds(content, gemId);
  const cardId = gemHeirloom(content, gemId);
  const top = thresholds[thresholds.length - 1]!;
  const earned = state.mastery.heirloomsPaid.includes(gemId);
  const reward: GemReward | null = cardId
    ? {
        cardId,
        earned,
        progress: earned ? 1 : Math.min(1, Math.max(0, total.div(top).toNumber())),
        threshold: top,
      }
    : null;
  return { ...info(thresholds, tier, total), total, reward };
}

export interface BossMasteryInfo extends MasteryInfo<number> {
  /** The best score (0..1) of the special dungeon. */
  value: number;
  /** Always true: only special dungeons have medals. */
  trial: boolean;
}

/** A special dungeon's medal. Null for dungeons (they have stage stars) and unknown ids. */
export function bossMastery(
  state: GameState,
  content: Content,
  dungeonId: string,
): BossMasteryInfo | null {
  const tier = state.mastery.bossTiers[dungeonId] ?? 0;
  if (content.trialById.has(dungeonId)) {
    const value = state.combat.trialBest[dungeonId] ?? 0;
    return {
      ...info(content.progression.trialMastery.thresholds, tier, value),
      value,
      trial: true,
    };
  }
  return null;
}

// ---- modifiers -------------------------------------------------------------------------------

function bonuses(
  perTier: readonly MasteryBonus[],
  tier: number,
  scope: ModifierScope,
  id: string,
): Modifier[] {
  if (tier <= 0) return [];
  return perTier.map((b) => ({
    stat: b.stat,
    kind: b.kind,
    value: b.value.mul(tier),
    scope,
    source: { kind: 'mastery', id },
  }));
}

/** Every mastery bonus of the settled tiers: per gem (scope resource), per special dungeon (scope
 *  dungeon). */
export function masteryModifiers(state: GameState, content: Content): Modifier[] {
  const p = content.progression;
  const out: Modifier[] = [];
  for (const [gem, tier] of Object.entries(state.mastery.gemTiers)) {
    if (!isProductionGem(content, gem)) continue;
    out.push(...bonuses(p.gemMastery.perTier, tier, { resource: gem }, gem));
  }
  for (const [id, tier] of Object.entries(state.mastery.bossTiers)) {
    if (!content.trialById.has(id)) continue;
    out.push(...bonuses(p.trialMastery.perTier, tier, { dungeon: id }, id));
  }
  return out;
}

// ---- counting and settling -------------------------------------------------------------------

/** Adds harvested gems to their lifetime totals (mutates `state`). Non-gems are ignored. */
export function countHarvest(
  state: GameState,
  content: Content,
  gains: Record<string, Decimal>,
): void {
  for (const [id, amount] of Object.entries(gains)) {
    if (amount.lte(0) || !isProductionGem(content, id)) continue;
    state.mastery.harvested[id] = (state.mastery.harvested[id] ?? new Decimal(0)).add(amount);
  }
}

/** Tiers the totals have reached now, keyed like the settled tiers (only tiers above 0). */
function reachedTiers(
  state: GameState,
  content: Content,
): { gems: Record<string, number>; bosses: Record<string, number> } {
  const p = content.progression;
  const gems: Record<string, number> = {};
  for (const [id, total] of Object.entries(state.mastery.harvested)) {
    const tier = isProductionGem(content, id) ? tierFor(gemThresholds(content, id), total) : 0;
    if (tier > 0) gems[id] = tier;
  }
  const bosses: Record<string, number> = {};
  for (const t of content.trials) {
    const tier = tierFor(p.trialMastery.thresholds, state.combat.trialBest[t.id] ?? 0);
    if (tier > 0) bosses[t.id] = tier;
  }
  return { gems, bosses };
}

const sameTiers = (a: Record<string, number>, b: Record<string, number>): boolean => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if ((a[k] ?? 0) !== (b[k] ?? 0)) return false;
  return true;
};

/** Whether a settled tier differs from what the totals reached (a settle would change it). */
export function masteryDue(state: GameState, content: Content): boolean {
  const reached = reachedTiers(state, content);
  return (
    !sameTiers(reached.gems, state.mastery.gemTiers) ||
    !sameTiers(reached.bosses, state.mastery.bossTiers)
  );
}

/**
 * Brings the settled tiers up to the totals (mutates `state`) and reports each tier gained as a
 * TierUp. Pass no report to settle silently (loading a save).
 */
export function settleMastery(state: GameState, content: Content, report?: TickReport): void {
  const reached = reachedTiers(state, content);
  const push = (
    kind: TierUp['kind'],
    before: Record<string, number>,
    after: Record<string, number>,
  ) => {
    for (const [id, to] of Object.entries(after)) {
      const from = before[id] ?? 0;
      if (to > from) report?.tierUps.push({ kind, id, from, to, metal: metalOf(to) });
    }
  };
  push('gem_mastery', state.mastery.gemTiers, reached.gems);
  push('boss_mastery', state.mastery.bossTiers, reached.bosses);
  state.mastery.gemTiers = reached.gems;
  state.mastery.bossTiers = reached.bosses;
  payGemHeirlooms(state, content, reached.gems, report);
}

/**
 * The top tier of a gem pays its worker Heirloom once (DESIGN.md: worker Heirlooms are earned by
 * gem mastery): a new card at ★1, or a star if the player already has it (as a repeat from the
 * Gate gave), nothing at the top star. `heirloomsPaid` remembers the gem, so a later change of the
 * ladders or a reload never pays it twice.
 */
function payGemHeirlooms(
  state: GameState,
  content: Content,
  tiers: Record<string, number>,
  report?: TickReport,
): void {
  for (const [gem, entry] of Object.entries(content.progression.gemMastery.gems)) {
    if (state.mastery.heirloomsPaid.includes(gem)) continue;
    if ((tiers[gem] ?? 0) < entry.thresholds.length) continue;
    state.mastery.heirloomsPaid.push(gem);
    const owned = state.cards.owned[entry.heirloom];
    if (!owned) state.cards.owned[entry.heirloom] = newOwnedCard('heirloom');
    else if (owned.stars < MAX_STARS) owned.stars += 1;
    report?.tierUps.push({
      kind: 'worker_heirloom',
      id: entry.heirloom,
      gem,
      from: 0,
      to: 1,
      metal: 'prismatic',
    });
  }
}
