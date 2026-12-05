import type { Card, Content, HeirloomNode, HeirloomTree, Skill } from '../data';
import { MAX_STARS } from '../data/schemas';
import { grantAccountXp } from './account';
import { cardsAtWork, cardSide, levelCap } from './cards';
import { collectModifiers, type Modifier } from './modifiers';
import { Decimal } from './num';
import { canAfford, finalPrice, pay, type Price } from './production';
import type { Rng } from './rng';
import { cloneState, newOwnedCard, type GameState, type OwnedCard } from './state';

/**
 * Heirlooms (DESIGN.md §5 Heirlooms, §7 Heirloom Gate, §10 Heirloom trees, §3 Heirloom Scrolls):
 * the Heirloom cards come only from the Heirloom Gate. A pull costs `gate.cost` Heirloom Scrolls
 * (the Spire pays them, spire.ts) and opens `gate.doors` doors, each a different Heirloom; the
 * player takes one whole. A repeat is a star; at the top star it pays card shards. Each Heirloom
 * has its own tree, bought with points from its stars and levels, acting while the Heirloom is at
 * work. Every number is in heirlooms.json. The open doors and the trees are kept through
 * Ascension.
 */

/**
 * The Heirloom cards in the shared type order (items.json): a type's Dragon Heirloom (batch 1)
 * first, then its later batches' in order (Leviathan).
 */
export function heirloomCards(content: Content): Card[] {
  const out: Card[] = [];
  for (const t of content.items.types) {
    out.push(...content.cards.filter((c) => c.heirloom && !c.shop && c.item.kind === t.kind));
  }
  return out;
}

/**
 * The Heirlooms a Gate door can show: the fighting ones. The worker Heirlooms are paid by gem
 * mastery (mastery.ts), the shop ones by their shops.
 */
export function gateHeirlooms(content: Content): Card[] {
  const earnedByMastery = new Set(
    Object.values(content.progression.gemMastery.gems).map((g) => g.heirloom),
  );
  return heirloomCards(content).filter((c) => !earnedByMastery.has(c.id));
}

/** The Heirloom becomes owned at its tier, ★1 Lv 1 (mutates `state`). */
function unlockHeirloom(state: GameState, cardId: string): void {
  state.cards.owned[cardId] = newOwnedCard('heirloom');
}

// ---- the gate ----------------------------------------------------------------------------------

export type HeirloomGateFailure = 'unaffordable' | 'doors-open';
export type HeirloomGateOutcome =
  { ok: true; state: GameState; doors: string[] } | { ok: false; reason: HeirloomGateFailure };

/** The price of a pull, through `cost.multiplier` (scope: portal). */
export function heirloomPullPrice(content: Content, modifiers: readonly Modifier[] = []): Price {
  const { cost, id } = content.heirlooms.gate;
  return finalPrice(cost.resource, cost.amount, modifiers, { portal: id });
}

/**
 * Opens the Gate: pays and picks `doors` different Heirlooms at random, those that can still grow
 * (not at ★6) first; if fewer than `doors` can, the ones at the top fill the rest. The doors are
 * kept in the state until `pickHeirloomDoor`, and a second pull waits for that pick.
 */
export function openHeirloomGate(
  state: GameState,
  content: Content,
  rng: Rng,
  modifiers: readonly Modifier[] = collectModifiers(state, content),
): HeirloomGateOutcome {
  if (state.heirlooms.doors) return { ok: false, reason: 'doors-open' };
  const price = heirloomPullPrice(content, modifiers);
  if (!canAfford(state, [price])) return { ok: false, reason: 'unaffordable' };
  const next = pay(state, [price]);
  const gate = content.heirlooms.gate;
  const shuffled = (list: Card[]): Card[] => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rng() * (i + 1)));
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    return a;
  };
  const all = gateHeirlooms(content);
  const growing = all.filter((c) => (next.cards.owned[c.id]?.stars ?? 0) < MAX_STARS);
  const topped = all.filter((c) => !growing.includes(c));
  const doors = [...shuffled(growing), ...shuffled(topped)].slice(0, gate.doors).map((c) => c.id);
  next.heirlooms.doors = doors;
  next.heirlooms.pulls += 1;
  grantAccountXp(next, content, content.account.xp.perPull, modifiers);
  return { ok: true, state: next, doors };
}

/** What taking a door did. */
export interface DoorResult {
  cardId: string;
  /** The Heirloom was new. */
  unlocked: boolean;
  /** A repeat gave a star. */
  starGained: boolean;
  /** Card shards a pick at the top star paid. */
  cardShards: number;
  /** The Heirloom's stars after the pick. */
  stars: number;
}

export type HeirloomDoorFailure = 'no-doors' | 'not-a-door';
export type HeirloomDoorOutcome =
  { ok: true; state: GameState; result: DoorResult } | { ok: false; reason: HeirloomDoorFailure };

/** Takes one open door: the whole Heirloom, or a star if owned, or card shards at ★6. */
export function pickHeirloomDoor(
  state: GameState,
  content: Content,
  cardId: string,
): HeirloomDoorOutcome {
  const doors = state.heirlooms.doors;
  if (!doors) return { ok: false, reason: 'no-doors' };
  if (!doors.includes(cardId)) return { ok: false, reason: 'not-a-door' };
  const next = cloneState(state);
  next.heirlooms.doors = null;
  const owned = next.cards.owned[cardId];
  const result: DoorResult = {
    cardId,
    unlocked: false,
    starGained: false,
    cardShards: 0,
    stars: 1,
  };
  if (!owned) {
    unlockHeirloom(next, cardId);
    result.unlocked = true;
  } else if (owned.stars < MAX_STARS) {
    owned.stars += 1;
    result.starGained = true;
    result.stars = owned.stars;
  } else {
    result.cardShards = content.heirlooms.gate.cardShardsAtTop;
    next.cards.shards += result.cardShards;
    result.stars = owned.stars;
  }
  return { ok: true, state: next, result };
}

/** One Heirloom as the gate's board and the Heirlooms tab show it. */
export interface HeirloomEntry {
  card: Card;
  side: 'mythic' | 'void';
  owned: OwnedCard | null;
  /** 0 while locked. */
  stars: number;
}

export function heirloomEntry(state: GameState, _content: Content, card: Card): HeirloomEntry {
  const owned = state.cards.owned[card.id] ?? null;
  return { card, side: cardSide(card), owned, stars: owned?.stars ?? 0 };
}

/** Everything the Heirloom Gate shows. */
export interface HeirloomGateInfo {
  id: string;
  name: string;
  price: Price;
  affordable: boolean;
  /** The doors a pull opens. */
  doorCount: number;
  /** The doors waiting for a pick (Heirloom card ids), or null. */
  doors: string[] | null;
  /** Heirlooms in the gate. */
  total: number;
  unlocked: number;
  pulls: number;
  entries: HeirloomEntry[];
}

export function heirloomGateInfo(
  state: GameState,
  content: Content,
  modifiers: readonly Modifier[] = collectModifiers(state, content),
): HeirloomGateInfo {
  const gate = content.heirlooms.gate;
  const price = heirloomPullPrice(content, modifiers);
  const entries = gateHeirlooms(content).map((c) => heirloomEntry(state, content, c));
  return {
    id: gate.id,
    name: gate.name,
    price,
    affordable: canAfford(state, [price]),
    doorCount: gate.doors,
    doors: state.heirlooms.doors,
    total: entries.length,
    unlocked: entries.filter((e) => e.owned).length,
    pulls: state.heirlooms.pulls,
    entries,
  };
}

// ---- Heirloom Scrolls --------------------------------------------------------------------------

const HEIRLOOM_SCROLL = 'heirloom_scroll';

function addScrolls(state: GameState, amount: Decimal): void {
  if (amount.lte(0)) return;
  state.resources[HEIRLOOM_SCROLL] = (state.resources[HEIRLOOM_SCROLL] ?? new Decimal(0)).add(
    amount,
  );
}

/**
 * Heirloom Scrolls a floor clear pays (DESIGN.md §3 Where Heirloom Scrolls come from): the first
 * win of a Nightmare last-floor boss, each later kill of one (`clears` kills), and every
 * `endlessDepthEvery`-th endless depth reached for the first time.
 */
export function heirloomScrollsForClear(
  content: Content,
  difficulty: string,
  kind: string,
  floor: number,
  first: boolean,
  clears: number,
): Decimal {
  const s = content.heirlooms.scrolls;
  if (difficulty === 'nightmare' && kind === 'boss') {
    return first
      ? s.nightmareBossFirstWin.add(s.nightmareBossKill.mul(Math.max(0, clears - 1)))
      : s.nightmareBossKill.mul(clears);
  }
  if (difficulty === 'endless' && first && floor % s.endlessDepthEvery === 0) {
    return s.endlessDepth;
  }
  return new Decimal(0);
}

/** Pays a floor clear's Heirloom Scrolls into `state` (mutates it); returns the amount. */
export function payHeirloomScrollsForClear(
  state: GameState,
  content: Content,
  difficulty: string,
  kind: string,
  floor: number,
  first: boolean,
  clears: number,
): Decimal {
  const amount = heirloomScrollsForClear(content, difficulty, kind, floor, first, clears);
  addScrolls(state, amount);
  return amount;
}

/** Heirloom Scrolls an Ascension pays: `ascension` from the `ascensionFrom`-th on. */
export function heirloomScrollsForAscension(content: Content, ascension: number): Decimal {
  const s = content.heirlooms.scrolls;
  return ascension >= s.ascensionFrom ? s.ascension : new Decimal(0);
}

// ---- trees -------------------------------------------------------------------------------------

/** Points an Heirloom has earned: `perStar` a star and one at each level of `points.levels`. */
export function heirloomPoints(content: Content, owned: OwnedCard | undefined): number {
  if (!owned) return 0;
  const { perStar, levels } = content.heirlooms.points;
  return owned.stars * perStar + levels.filter((l) => owned.level >= l).length;
}

function boughtNodes(state: GameState, cardId: string): string[] {
  return state.heirlooms.trees[cardId] ?? [];
}

/** Points spent in an Heirloom's tree. */
export function heirloomPointsSpent(state: GameState, content: Content, cardId: string): number {
  const tree = content.heirloomTreeByCard.get(cardId);
  if (!tree) return 0;
  return boughtNodes(state, cardId).reduce(
    (a, id) => a + (tree.nodes.find((n) => n.id === id)?.cost ?? 0),
    0,
  );
}

export type HeirloomNodeState = 'bought' | 'open' | 'locked';

/** A node as the tree shows it. */
export interface HeirloomNodeInfo {
  node: HeirloomNode;
  state: HeirloomNodeState;
  /** Open and the points are there. */
  affordable: boolean;
}

export interface HeirloomTreeInfo {
  tree: HeirloomTree;
  earned: number;
  spent: number;
  free: number;
  nodes: HeirloomNodeInfo[];
  /** The duel skill the capstone gives, while it is bought. */
  skill: Skill | null;
  /** Levels where the next points come (the ones not reached yet). */
  nextLevels: number[];
}

export function heirloomTreeInfo(
  state: GameState,
  content: Content,
  cardId: string,
): HeirloomTreeInfo | null {
  const tree = content.heirloomTreeByCard.get(cardId);
  if (!tree) return null;
  const owned = state.cards.owned[cardId];
  const bought = new Set(boughtNodes(state, cardId));
  const earned = heirloomPoints(content, owned);
  const spent = heirloomPointsSpent(state, content, cardId);
  const free = Math.max(0, earned - spent);
  const nodes = tree.nodes.map((node): HeirloomNodeInfo => {
    if (bought.has(node.id)) return { node, state: 'bought', affordable: false };
    const open =
      owned !== undefined &&
      (node.requires.length === 0 || node.requires.some((r) => bought.has(r)));
    return { node, state: open ? 'open' : 'locked', affordable: open && node.cost <= free };
  });
  return {
    tree,
    earned,
    spent,
    free,
    nodes,
    skill: heirloomSkill(state, content, cardId),
    nextLevels: owned
      ? content.heirlooms.points.levels.filter(
          (l) => owned.level < l && l <= levelCap(content, owned),
        )
      : content.heirlooms.points.levels,
  };
}

export type HeirloomTreeFailure = 'unknown' | 'not-owned' | 'bought' | 'locked' | 'points';

/** Buys a node of an Heirloom's tree: owned, not bought, a required node bought, points free. */
export function buyHeirloomNode(
  state: GameState,
  content: Content,
  cardId: string,
  nodeId: string,
): { ok: true; state: GameState } | { ok: false; reason: HeirloomTreeFailure } {
  const info = heirloomTreeInfo(state, content, cardId);
  const node = info?.nodes.find((n) => n.node.id === nodeId);
  if (!info || !node) return { ok: false, reason: 'unknown' };
  if (!state.cards.owned[cardId]) return { ok: false, reason: 'not-owned' };
  if (node.state === 'bought') return { ok: false, reason: 'bought' };
  if (node.state === 'locked') return { ok: false, reason: 'locked' };
  if (!node.affordable) return { ok: false, reason: 'points' };
  const next = cloneState(state);
  next.heirlooms.trees[cardId] = [...boughtNodes(state, cardId), nodeId];
  return { ok: true, state: next };
}

/** Clears an Heirloom's tree (free respec, DESIGN.md §10 Heirloom trees in detail). */
export function respecHeirloomTree(state: GameState, cardId: string): GameState {
  if (boughtNodes(state, cardId).length === 0) return state;
  const next = cloneState(state);
  delete next.heirlooms.trees[cardId];
  return next;
}

/** The skill an Heirloom fights with while a bought node gives one (its capstone); else null. */
export function heirloomSkill(state: GameState, content: Content, cardId: string): Skill | null {
  const tree = content.heirloomTreeByCard.get(cardId);
  if (!tree) return null;
  const bought = new Set(boughtNodes(state, cardId));
  for (const node of tree.nodes) {
    if (node.skill && bought.has(node.id)) return content.skillById.get(node.skill) ?? null;
  }
  return null;
}

/**
 * The modifiers of the bought tree nodes of every Heirloom at work (source `heirloom`, id
 * `<card>:<node>`): a fighting Heirloom's act everywhere while it is in the fighting loadout, a
 * worker's at its place only. Signature power (`burst.power` flat) acts on the Heirloom's own
 * signature (id `<card>:signature`; the duel gives it to that card only), on top of its own
 * ability's signature: the ability sets the signature (a `set`, applied after flat), so the tree's
 * points are added to that set value.
 * Read by `collectModifiers`.
 */
export function heirloomTreeModifiers(state: GameState, content: Content): Modifier[] {
  const out: Modifier[] = [];
  // collectModifiers is hot: nothing bought in any tree means nothing to look up
  if (Object.keys(state.heirlooms.trees).length === 0) return out;
  for (const { cardId, scope } of cardsAtWork(state, content)) {
    const tree = content.heirloomTreeByCard.get(cardId);
    const card = content.cardById.get(cardId);
    if (!tree || !card || !state.cards.owned[cardId]) continue;
    const bought = new Set(boughtNodes(state, cardId));
    let signature = new Decimal(0);
    for (const node of tree.nodes) {
      if (!bought.has(node.id)) continue;
      const source = { kind: 'heirloom' as const, id: `${cardId}:${node.id}` };
      for (const m of node.modifiers) {
        if (m.stat === 'burst.power' && m.kind === 'flat' && card.job === 'fighting') {
          signature = signature.add(m.value);
          continue;
        }
        out.push({ ...m, ...(scope ? { scope: { ...m.scope, ...scope } } : {}), source });
      }
    }
    if (signature.gt(0) && card.job === 'fighting') {
      const own = card.ability.modifiers.find((m) => m.stat === 'burst.power' && m.kind === 'set');
      const source = { kind: 'heirloom' as const, id: `${cardId}:signature` };
      out.push(
        own
          ? {
              stat: 'burst.power',
              kind: 'set',
              value: own.value.add(signature),
              scope: own.scope,
              source,
            }
          : {
              stat: 'burst.power',
              kind: 'flat',
              value: signature,
              scope: { job: 'fighting' },
              source,
            },
      );
    }
  }
  return out;
}
