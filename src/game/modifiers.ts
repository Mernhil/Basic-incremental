import type { Content, ModifierData, ModifierKind, ModifierScope, Stat } from '../data';
import { Decimal, type DecimalSource } from './num';
import type { GameState } from './state';
import { detectSets } from './theme';
import { cardModifiers } from './cards';
import { masteryModifiers } from './mastery';
import { prestigeModifiers } from './prestige';
import { accountModifiers } from './account';
import { perkModifiers } from './upgrades';
import { trainingModifiers } from './training';
import { tierRewardModifiers } from './tierRewards';
import { elementModifiers } from './elements';
import { bondModifiers } from './bonds';
import { teamBonusModifiers } from './synergy';
import { heirloomTreeModifiers } from './heirlooms';
import { farmingModifiers } from './farming';
import { challengeModifiers, restrictModifiers, restrictedView } from './challenges';
import { shopPerkModifiers } from './shopPerks';

/**
 * The shared modifier pipeline (DESIGN.md §14). Every tunable number goes through
 * `computeStat`, fed by modifiers from skill trees, owned items, sets, cards and prestige,
 * so balancing means editing data.
 */

export const MODIFIER_SOURCE_KINDS = [
  'cosmetic',
  'set',
  'skill',
  'enhancement',
  'card',
  'prestige',
  'achievement',
  /** Gem mastery and boss medals (DESIGN.md §4, §6). */
  'mastery',
  /** Account level rewards: the reward track's cost cap bumps (DESIGN.md §10). */
  'account',
  /** Upgrade shelf purchases (DESIGN.md §4). */
  'upgrade',
  /** Elements in combat: weakness, resistance and matching workers (DESIGN.md §6). */
  'element',
  /** Bonds: a named pair of cards at work together (DESIGN.md §15). */
  'bond',
  /** Ascension challenges: a run's rule and the rewards earned (DESIGN.md §15). */
  'challenge',
  /** Heirloom trees: the bought nodes of the Heirlooms at work (DESIGN.md §10 Heirloom trees). */
  'heirloom',
  /** Arena and raid shop Heirloom perks (DESIGN.md Arena and raids). */
  'shop',
  /** Farming post traits (DESIGN.md §2 A team farms a finished dungeon). */
  'farm',
] as const;
export type ModifierSourceKind = (typeof MODIFIER_SOURCE_KINDS)[number];

export interface ModifierSource {
  kind: ModifierSourceKind;
  /** Id of the item, set, skill node, card, ... that grants it. */
  id: string;
}

export interface Modifier extends ModifierData {
  source: ModifierSource;
}

/** Where a stat is being read: the job, producer, dungeon, ... it applies to. */
export type StatContext = ModifierScope;

export interface StatResult {
  base: Decimal;
  value: Decimal;
  /** Modifiers that matched, in the order they were applied. For tooltip breakdowns. */
  applied: Modifier[];
}

/** A modifier applies when every key of its scope equals the same key of the context. */
export function scopeMatches(scope: ModifierScope | undefined, context: StatContext): boolean {
  if (!scope) return true;
  for (const key of Object.keys(scope) as (keyof ModifierScope)[]) {
    const wanted = scope[key];
    if (wanted !== undefined && context[key] !== wanted) return false;
  }
  return true;
}

const ORDER: readonly ModifierKind[] = ['flat', 'percent', 'mult', 'set', 'min', 'max'];

/** The modifiers of one stat, in their original order, split by kind. */
type ByKind = Partial<Record<ModifierKind, Modifier[]>>;

interface StatIndex {
  /** Length of the list when it was indexed: a list that grew since is indexed again. */
  length: number;
  byStat: Map<Stat, Modifier[]>;
}

/**
 * Modifier lists by stat, remembered per list. One list (the result of `collectModifiers`) is
 * read for many stats in a row, so each read looks only at its own stat's modifiers instead of
 * the whole list. The order inside a stat is the list's order, so results do not change.
 */
const indexes = new WeakMap<readonly Modifier[], StatIndex>();

function modifiersOf(stat: Stat, modifiers: readonly Modifier[]): readonly Modifier[] {
  let index = indexes.get(modifiers);
  if (!index || index.length !== modifiers.length) {
    const byStat = new Map<Stat, Modifier[]>();
    for (const m of modifiers) {
      const list = byStat.get(m.stat);
      if (list) list.push(m);
      else byStat.set(m.stat, [m]);
    }
    index = { length: modifiers.length, byStat };
    indexes.set(modifiers, index);
  }
  return index.byStat.get(stat) ?? NONE;
}
const NONE: readonly Modifier[] = [];

/** The modifiers of `stat` that apply in `context`, split by kind in one pass. */
function matchingByKind(
  stat: Stat,
  modifiers: readonly Modifier[],
  context: StatContext,
): ByKind | null {
  let out: ByKind | null = null;
  for (const m of modifiersOf(stat, modifiers)) {
    if (!scopeMatches(m.scope, context)) continue;
    out ??= {};
    const list = out[m.kind];
    if (list) list.push(m);
    else out[m.kind] = [m];
  }
  return out;
}

/** Applies the kinds in their fixed order (see computeStat). */
function applyKinds(start: Decimal, kinds: ByKind): Decimal {
  let value = start;
  const flat = kinds.flat;
  if (flat) value = value.add(sum(flat));

  const percent = kinds.percent;
  if (percent) value = value.mul(sum(percent).div(100).add(1));

  const mult = kinds.mult;
  if (mult) for (const m of mult) value = value.mul(m.value);

  const set = kinds.set;
  if (set) value = set[set.length - 1]!.value;

  const floors = kinds.min;
  if (floors) value = Decimal.max(value, floors.map((m) => m.value).reduce(maxOf));

  const caps = kinds.max;
  if (caps) value = Decimal.min(value, caps.map((m) => m.value).reduce(minOf));

  return value;
}

/**
 * Applies modifiers to `base` in a fixed order:
 * base -> + flat (summed) -> x (1 + percent sum / 100) -> x each mult -> set (last wins)
 * -> min (floor: the highest one) -> max (cap: the lowest one). A cap beats a floor.
 */
export function computeStat(
  stat: Stat,
  base: DecimalSource,
  modifiers: readonly Modifier[],
  context: StatContext = {},
): StatResult {
  const start = new Decimal(base);
  const kinds = matchingByKind(stat, modifiers, context);
  if (!kinds) return { base: start, value: start, applied: [] };
  const applied = ORDER.flatMap((kind) => kinds[kind] ?? []);
  return { base: start, value: applyKinds(start, kinds), applied };
}

function sum(mods: Modifier[]): Decimal {
  return mods.reduce((acc, m) => acc.add(m.value), new Decimal(0));
}
const maxOf = (a: Decimal, b: Decimal): Decimal => Decimal.max(a, b);
const minOf = (a: Decimal, b: Decimal): Decimal => Decimal.min(a, b);

/** Shorthand when only the number is needed (it skips the breakdown list). */
export function statValue(
  stat: Stat,
  base: DecimalSource,
  modifiers: readonly Modifier[],
  context: StatContext = {},
): Decimal {
  const start = new Decimal(base);
  const kinds = matchingByKind(stat, modifiers, context);
  return kinds ? applyKinds(start, kinds) : start;
}

const withSource =
  (source: ModifierSource) =>
  (data: ModifierData): Modifier => ({ ...data, source });

/**
 * Every modifier currently active for this state. Later systems (skill trees, cards, prestige,
 * achievements) add their sources here, so callers never need to know where a bonus comes from.
 */
export function collectModifiers(state: GameState, content: Content): Modifier[] {
  const out: Modifier[] = [];

  // Owning a cosmetic grants its buff whether or not it is worn.
  for (const id of Object.keys(state.cosmetics.owned)) {
    const cosmetic = content.cosmeticById.get(id);
    if (!cosmetic) continue;
    out.push(...cosmetic.ownedModifiers.map(withSource({ kind: 'cosmetic', id })));
  }

  // Fully equipped sets grant their set bonus.
  for (const status of detectSets(content, state.cosmetics.loadout)) {
    if (!status.complete) continue;
    const set = content.setById.get(status.set);
    if (set) out.push(...set.modifiers.map(withSource({ kind: 'set', id: set.id })));
  }

  // Cards in the loadouts: main abilities (with main growth) and support effects.
  // A challenge run may leave some cards out (Lone Wolf, Common Folk): the card-reading
  // collectors see the loadout without them.
  const view = restrictedView(state, content);
  out.push(...cardModifiers(view, content));

  // Settled gem mastery tiers and boss medals.
  out.push(...masteryModifiers(state, content));

  // Starlight shop levels (Ascension).
  out.push(...prestigeModifiers(state, content));

  // Account tree ranks, reward track cost cap bumps, card enhancements.
  out.push(...accountModifiers(view, content));

  // The trees of the Heirlooms at work (DESIGN.md §10 Heirloom trees); after the cards, so a tree's
  // signature power can stand on its Heirloom's own.
  out.push(...heirloomTreeModifiers(view, content));

  // Completed card tiers (DESIGN.md §2 Summoning, Tier completion reward).
  out.push(...tierRewardModifiers(state, content));

  // Milestone picks (DESIGN.md §4).
  out.push(...perkModifiers(state, content));
  out.push(...trainingModifiers(state, content));

  // The loadout's elements against each boss.
  out.push(...elementModifiers(view, content));

  // Named pairs of cards at work together.
  out.push(...bondModifiers(state, content));
  out.push(...teamBonusModifiers(state, content));

  // Arena and raid shop Heirloom perks: scoped to the arena or the raid bosses.
  out.push(...shopPerkModifiers(state, content));

  // Ascension challenges: rewards earned, the active rule's penalties, Training taken away.
  out.push(...challengeModifiers(state, content));

  // Farming posts: the traits picked at their milestones, scoped to their dungeon.
  out.push(...farmingModifiers(state, content));

  return strengthen(restrictModifiers(state, content, out));
}

/** A modifier made `factor` times as strong: flat and percent scale, a mult its part above 1. */
function scaled(m: Modifier, factor: Decimal): Modifier {
  if (m.kind === 'flat' || m.kind === 'percent') return { ...m, value: m.value.mul(factor) };
  if (m.kind === 'mult') return { ...m, value: m.value.sub(1).mul(factor).add(1) };
  return m;
}

/**
 * The skill tree's strength stats (DESIGN.md §10): `tool.strength` scales what the tool lines give
 * (per job); `element.bonus`, `element.resist` and `element.production` what the elements give.
 * They act on the finished list, so each reads only the skills' own modifiers.
 */
function strengthen(list: Modifier[]): Modifier[] {
  const hasStrength = list.some(
    (m) =>
      m.stat === 'tool.strength' ||
      m.stat === 'element.bonus' ||
      m.stat === 'element.resist' ||
      m.stat === 'element.production',
  );
  if (!hasStrength) return list;
  const read = (stat: Stat, context: StatContext = {}): Decimal =>
    Decimal.max(statValue(stat, 1, list, context), 0);
  return list.map((m) => {
    if (m.source.kind === 'upgrade' && m.source.id.startsWith('tool:')) {
      return scaled(m, read('tool.strength', m.scope?.job ? { job: m.scope.job } : {}));
    }
    if (m.source.kind !== 'element') return m;
    if (m.stat === 'production.rate') return scaled(m, read('element.production'));
    return scaled(m, read(m.value.lt(0) ? 'element.resist' : 'element.bonus'));
  });
}
