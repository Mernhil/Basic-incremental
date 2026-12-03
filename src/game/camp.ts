import type { Content, ProductionJob } from '../data';
import { cardStatPower } from './cards';
import { challengeWorkerLimit } from './challenges';
import { workerElementModifier } from './elements';
import { collectModifiers, statValue, type Modifier } from './modifiers';
import { Decimal } from './num';
import {
  canAfford,
  finalPrice,
  isProducerUnlocked,
  pay,
  producersOf,
  type Price,
  type Producer,
} from './production';
import { cloneState, isOnTrip, type CampSlot, type GameState, type OwnedCard } from './state';

/**
 * The base camp (DESIGN.md section 2 Base camp): one camp level, paid in woods and ores, opens
 * farming slots in the forest (woods, axe cards) and the cave (ores, pickaxe cards) and lifts what
 * every slot brings. A slot belongs to one material (a tree or a vein): when a level opens it the
 * player places it on the node they choose, and a card on it farms that node's material. Until it
 * is placed, an open slot waits and farms nothing. The stock fills by
 * itself through the tick, offline too. A card is in one slot at a time, never also in the
 * fighting loadout (a farming card is a logging or mining card, and the loadout holds fighting
 * cards), and never also at the forge or away on an expedition.
 *
 * Every function is pure: state changes return a new state. Every number goes through the
 * modifier pipeline (`production.rate` for what a slot brings, `cost.multiplier` for the level).
 */

export const CAMP_PLACES = ['forest', 'cave'] as const;
export type CampPlace = (typeof CAMP_PLACES)[number];

/** The job of a place's cards and materials: the forest is logging, the cave mining. */
export function placeJob(place: CampPlace): ProductionJob {
  return place === 'forest' ? 'logging' : 'mining';
}

export type CampFailure =
  | 'unknown'
  /** The slot is not open (past the open count). */
  | 'slot-locked'
  /** The material is not open yet (its dungeon is not cleared). */
  | 'material-locked'
  /** The slot has no material yet: it waits to be placed on a node. */
  | 'slot-unplaced'
  /** No open slot is waiting to be placed. */
  | 'nothing-to-place'
  | 'not-owned'
  /** A mining card in the forest or a logging card in the cave, or a fighting card. */
  | 'wrong-job'
  /** The card is away on an expedition. */
  | 'on-expedition'
  | 'unaffordable';

export type CampResult = { ok: true; state: GameState } | { ok: false; reason: CampFailure };
const fail = (reason: CampFailure): CampResult => ({ ok: false, reason });

export function campLevel(state: GameState): number {
  return Math.max(1, Math.floor(state.camp.level));
}

// ---- slots -----------------------------------------------------------------------------------

/** Slots the camp level alone opens in a place (the last table row at or below the level). */
export function levelSlots(content: Content, place: CampPlace, level: number): number {
  let open = 0;
  for (const row of content.camp.slots) if (row.level <= level) open = row[place];
  return open;
}

/** How many slots of a place are open: the camp level's alone (Wider Grounds raises yield, not slots). */
export function openSlots(state: GameState, content: Content, place: CampPlace): number {
  return levelSlots(content, place, campLevel(state));
}

/** The slot at `index` (an empty slot when it was never filled). */
export function slotAt(state: GameState, place: CampPlace, index: number): CampSlot {
  return state.camp[place][index] ?? { material: null, card: null };
}

/** The material a slot farms: its node's when placed and open, else none (a waiting slot farms nothing). */
export function slotMaterial(
  state: GameState,
  content: Content,
  place: CampPlace,
  index: number,
): Producer | null {
  const job = placeJob(place);
  const chosen = slotAt(state, place, index).material;
  if (chosen && isProducerUnlocked(state, content, job, chosen)) {
    return producersOf(content, job).find((p) => p.id === chosen) ?? null;
  }
  return null;
}

/** The open slots of a place that no node holds yet, in slot order (they wait for a "place here"). */
export function waitingSlots(state: GameState, content: Content, place: CampPlace): number[] {
  const out: number[] = [];
  const open = openSlots(state, content, place);
  for (let index = 0; index < open; index += 1) {
    if (slotAt(state, place, index).material === null) out.push(index);
  }
  return out;
}

/** A card working a slot that counts: owned, of the place's job, not away, once, in an open slot. */
export interface SlotWorker {
  place: CampPlace;
  index: number;
  card: string;
  material: Producer;
}

function validCard(state: GameState, content: Content, place: CampPlace, id: string): boolean {
  const card = content.cardById.get(id);
  return !!card && card.job === placeJob(place) && !!state.cards.owned[id] && !isOnTrip(state, id);
}

/**
 * The cards that farm now, forest first, in slot order. A card that is gone, away, of the wrong
 * job, repeated, in a closed slot or past an Ascension challenge's worker limit is left out, so
 * nothing broken stays assigned.
 */
export function slotWorkers(state: GameState, content: Content): SlotWorker[] {
  const out: SlotWorker[] = [];
  const seen = new Set<string>();
  const limit = challengeWorkerLimit(state, content) ?? Infinity;
  for (const place of CAMP_PLACES) {
    const open = openSlots(state, content, place);
    for (let index = 0; index < open && out.length < limit; index += 1) {
      const slot = slotAt(state, place, index);
      if (!slot.card || seen.has(slot.card) || !validCard(state, content, place, slot.card)) {
        continue;
      }
      const material = slotMaterial(state, content, place, index);
      if (!material) continue;
      seen.add(slot.card);
      out.push({ place, index, card: slot.card, material });
    }
  }
  return out;
}

/** Cards working a slot now. */
export function workersUsed(state: GameState, content: Content): number {
  return slotWorkers(state, content).length;
}

/** The slot a card works, or null. */
export function slotOfCard(
  state: GameState,
  content: Content,
  cardId: string,
): { place: CampPlace; index: number } | null {
  const worker = slotWorkers(state, content).find((w) => w.card === cardId);
  return worker ? { place: worker.place, index: worker.index } : null;
}

/** The slot a card is assigned to, working or not (for taking it off before moving it). */
function assignedSlot(
  state: GameState,
  cardId: string,
): { place: CampPlace; index: number } | null {
  for (const place of CAMP_PLACES) {
    const index = state.camp[place].findIndex((s) => s.card === cardId);
    if (index >= 0) return { place, index };
  }
  return null;
}

function setSlot(
  state: GameState,
  place: CampPlace,
  index: number,
  patch: Partial<CampSlot>,
): void {
  const slots = state.camp[place];
  while (slots.length <= index) slots.push({ material: null, card: null });
  slots[index] = { ...slots[index]!, ...patch };
}

/**
 * Puts a card on a slot, or with `cardId` null takes the slot's card off. A card is in one slot at
 * a time: it leaves any other slot or the forge; the card it replaces goes back to the
 * collection. Needs the slot open and a card of the place's job, owned and not away.
 */
export function assignSlotCard(
  state: GameState,
  content: Content,
  place: CampPlace,
  index: number,
  cardId: string | null,
): CampResult {
  if (!Number.isInteger(index) || index < 0) return fail('unknown');
  if (index >= openSlots(state, content, place)) return fail('slot-locked');
  if (slotAt(state, place, index).material === null) return fail('slot-unplaced');
  const next = cloneState(state);
  if (cardId === null) {
    setSlot(next, place, index, { card: null });
    return { ok: true, state: next };
  }
  const card = content.cardById.get(cardId);
  if (!card) return fail('unknown');
  if (!state.cards.owned[cardId]) return fail('not-owned');
  if (card.job !== placeJob(place)) return fail('wrong-job');
  if (isOnTrip(state, cardId)) return fail('on-expedition');
  const from = assignedSlot(next, cardId);
  if (from) setSlot(next, from.place, from.index, { card: null });
  if (next.production.forge.worker === cardId) next.production.forge.worker = null;
  setSlot(next, place, index, { card: cardId });
  return { ok: true, state: next };
}

/**
 * Places the next waiting slot of a place on a node (a tree or a vein of the place, already open).
 * Slots are placed in the order they opened; a placed slot stays on its node.
 */
export function placeSlot(
  state: GameState,
  content: Content,
  place: CampPlace,
  materialId: string,
): CampResult {
  const job = placeJob(place);
  if (!producersOf(content, job).some((p) => p.id === materialId)) return fail('unknown');
  if (!isProducerUnlocked(state, content, job, materialId)) return fail('material-locked');
  const index = waitingSlots(state, content, place)[0];
  if (index === undefined) return fail('nothing-to-place');
  const next = cloneState(state);
  setSlot(next, place, index, { material: materialId });
  return { ok: true, state: next };
}

/**
 * Puts an open slot on a node directly, placed or not. The screens never call it (a slot is placed
 * once, in order, with `placeSlot`); the balance sim uses it to lay out a whole camp at once.
 */
export function setSlotMaterial(
  state: GameState,
  content: Content,
  place: CampPlace,
  index: number,
  materialId: string,
): CampResult {
  if (!Number.isInteger(index) || index < 0) return fail('unknown');
  if (index >= openSlots(state, content, place)) return fail('slot-locked');
  const job = placeJob(place);
  if (!producersOf(content, job).some((p) => p.id === materialId)) return fail('unknown');
  if (!isProducerUnlocked(state, content, job, materialId)) return fail('material-locked');
  const next = cloneState(state);
  setSlot(next, place, index, { material: materialId });
  return { ok: true, state: next };
}

/** The open slots on a node (their indexes in the place), in slot order. */
export function nodeSlots(
  state: GameState,
  content: Content,
  place: CampPlace,
  materialId: string,
): number[] {
  const out: number[] = [];
  const open = openSlots(state, content, place);
  for (let index = 0; index < open; index += 1) {
    if (slotAt(state, place, index).material === materialId) out.push(index);
  }
  return out;
}

// ---- the camp level ----------------------------------------------------------------------------

/** The level's lines as the data sets them, before the slots narrow them: gem and price, no modifiers. */
export function campLevelLines(state: GameState, content: Content): Price[] {
  const level = campLevel(state);
  const bought = Math.max(0, level - content.camp.startLevel);
  return content.camp.levelCost
    .filter((line) => line.fromLevel <= level)
    .map((line) => ({ resource: line.resource, amount: line.base.mul(line.growth.pow(bought)) }));
}

/** The gems of the open nodes that hold at least one placed slot (the level's payable gems). */
function farmedGems(state: GameState, content: Content): Set<string> {
  const out = new Set<string>();
  for (const place of CAMP_PLACES) {
    const open = openSlots(state, content, place);
    for (let index = 0; index < open; index += 1) {
      const node = slotMaterial(state, content, place, index);
      if (node) out.add(node.resource);
    }
  }
  return out;
}

/** The gems of the nodes open from the start (no dungeon to clear): what a camp with no placed slot pays. */
function startingGems(content: Content): Set<string> {
  return new Set(
    [...content.trees, ...content.mines].filter((p) => !p.unlockedByDungeon).map((p) => p.resource),
  );
}

/**
 * What the next camp level costs. Each `levelCost` line is base x growth to the power of the levels
 * bought, but only the gems of open nodes that hold a placed slot are asked (with none placed: the
 * gems of the nodes open from the start), so the camp never asks for what cannot be farmed. The
 * lines left out are shared over the payable ones by farm time (seconds of one power-1 slot on the
 * line's own material, paid back in the payable gems in proportion to their own lines), so the level
 * costs about the same farm time whatever the slots are on (`missingShare` of the left-out value, 1 = all of it). The result goes
 * through `cost.multiplier`.
 */
export function campLevelCost(
  state: GameState,
  content: Content,
  modifiers: readonly Modifier[] = collectModifiers(state, content),
): Price[] {
  const lines = campLevelLines(state, content);
  const farmed = farmedGems(state, content);
  const allowed = farmed.size > 0 ? farmed : startingGems(content);
  let payable = lines.filter((l) => allowed.has(l.resource));
  if (payable.length === 0) payable = lines.slice(0, 1);
  // the left-out lines are shared by farm time, not by gem count: each line is worth the seconds one
  // power-1 slot of its own material needs (amount / baseRate), and the payable gems take those
  // seconds over at their own rate, in proportion to their own lines
  const rateOf = (resource: string): Decimal =>
    [...content.trees, ...content.mines].find((p) => p.resource === resource)?.baseRate ??
    new Decimal(1);
  const seconds = (l: Price): Decimal => l.amount.div(rateOf(l.resource));
  const paySec = payable.reduce((sum, l) => sum.add(seconds(l)), new Decimal(0));
  const leftSec = lines
    .filter((l) => !payable.includes(l))
    .reduce((sum, l) => sum.add(seconds(l)), new Decimal(0));
  const factor = paySec.gt(0)
    ? leftSec.mul(content.camp.missingShare).add(paySec).div(paySec)
    : new Decimal(1);
  return payable.map(({ resource, amount }) =>
    finalPrice(resource, amount.mul(factor), modifiers, { resource }),
  );
}

/** Raises the camp one level, paid in woods and ores. */
export function upgradeCamp(
  state: GameState,
  content: Content,
  modifiers: readonly Modifier[] = collectModifiers(state, content),
): CampResult {
  const prices = campLevelCost(state, content, modifiers);
  if (!canAfford(state, prices)) return fail('unaffordable');
  const next = pay(state, prices);
  next.camp.level = campLevel(state) + 1;
  return { ok: true, state: next };
}

// ---- what a slot brings ------------------------------------------------------------------------

/**
 * A card's farming power: its tier's number (`production.json` `workers.tierPower`) times its
 * level and star power. 0 for an unknown card.
 */
export function workerPower(content: Content, cardId: string, owned: OwnedCard): number {
  const card = content.cardById.get(cardId);
  if (!card) return 0;
  return (
    content.production.workers.tierPower[card.tier === 'heirloom' ? 'mythic' : card.tier] *
    cardStatPower(content, owned)
  );
}

/** The camp's lift on every slot: 1 plus `yieldPercentPerLevel` percent per level above 1. */
export function campYieldFactor(state: GameState, content: Content): Decimal {
  return content.camp.yieldPercentPerLevel
    .mul(Math.max(0, campLevel(state) - 1))
    .div(100)
    .add(1);
}

/** The scope a slot's output, its card's ability and its element bonus act in. */
export function workerScope(place: CampPlace, material: Producer): NonNullable<Modifier['scope']> {
  return { job: placeJob(place), producer: material.id };
}

/**
 * The farming cards' own abilities and element bonuses, scoped to their material (source `card` or
 * `element`). Read by `collectModifiers` through `cardModifiers`.
 */
export function workerModifiers(state: GameState, content: Content): Modifier[] {
  const out: Modifier[] = [];
  for (const worker of slotWorkers(state, content)) {
    const card = content.cardById.get(worker.card);
    if (!card || card.job === 'fighting') continue;
    const scope = workerScope(worker.place, worker.material);
    for (const m of card.worker.modifiers) {
      out.push({
        ...m,
        scope: { ...m.scope, ...scope },
        source: { kind: 'card', id: worker.card },
      });
    }
    out.push(...workerElementModifier(content, worker.card, worker.material.id, scope));
  }
  return out;
}

/**
 * One slot's output per second: the material's base rate times the camp's lift and the card's
 * power, through `production.rate`.
 */
export function slotRate(
  state: GameState,
  content: Content,
  worker: SlotWorker,
  modifiers: readonly Modifier[],
): Decimal {
  const owned = state.cards.owned[worker.card];
  if (!owned) return new Decimal(0);
  const base = worker.material.baseRate
    .mul(campYieldFactor(state, content))
    .mul(workerPower(content, worker.card, owned));
  return Decimal.max(
    statValue('production.rate', base, modifiers, {
      ...workerScope(worker.place, worker.material),
      resource: worker.material.resource,
    }),
    0,
  );
}

/** Every farming slot's output per second, in `slotWorkers` order. */
export function slotRates(
  state: GameState,
  content: Content,
  modifiers: readonly Modifier[] = collectModifiers(state, content),
): { worker: SlotWorker; rate: Decimal }[] {
  return slotWorkers(state, content).map((worker) => ({
    worker,
    rate: slotRate(state, content, worker, modifiers),
  }));
}

/** Resource id -> gained per second by every farming slot together. */
export function campPerSecond(
  state: GameState,
  content: Content,
  modifiers: readonly Modifier[] = collectModifiers(state, content),
): Record<string, Decimal> {
  const out: Record<string, Decimal> = {};
  for (const { worker, rate } of slotRates(state, content, modifiers)) {
    const resource = worker.material.resource;
    out[resource] = (out[resource] ?? new Decimal(0)).add(rate);
  }
  return out;
}

/** The material a card farms now (its id), or null: where the card detail says it works. */
export function workplaceOf(state: GameState, content: Content, cardId: string): string | null {
  return slotWorkers(state, content).find((w) => w.card === cardId)?.material.id ?? null;
}

/**
 * What one slot of a material brings per second with a power-1 card at the current camp level,
 * through `production.rate`. Expedition gem rewards are seconds of this.
 */
export function materialRate(
  state: GameState,
  content: Content,
  material: Producer,
  modifiers: readonly Modifier[],
): Decimal {
  const place: CampPlace = content.treeById.has(material.id) ? 'forest' : 'cave';
  return Decimal.max(
    statValue(
      'production.rate',
      material.baseRate.mul(campYieldFactor(state, content)),
      modifiers,
      { ...workerScope(place, material), resource: material.resource },
    ),
    0,
  );
}
