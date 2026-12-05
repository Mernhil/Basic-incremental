import {
  DIRECTIONS,
  type CardElement,
  type Content,
  type Direction,
  type MoveEffectKind,
} from '../data';
import { loadoutCards } from './cards';
import { cardMoves, type CardMoves } from './moves';
import type { Modifier } from './modifiers';
import { Decimal } from './num';
import type { GameState } from './state';

/**
 * Abilities read at a glance and combine (DESIGN.md): each card names what it sets up and what it
 * pays off, the loadout shows which setup and payoff pairs its four cards make, and cards that
 * belong together (one element, one weapon family, one direction, one faction) give a team bonus. The pairs and bonus numbers
 * are data (moves.json `combos`, `teamBonuses`); the bonus enters the game as modifiers like a bond.
 */

export interface CardTags {
  /** Effect kinds the card puts up that a combo's payoff waits for, once each. */
  setsUp: MoveEffectKind[];
  /** Effect kinds the card's payoffs wait for (their `needs`), once each. */
  paysOff: MoveEffectKind[];
}

/** What a card sets up and pays off, from the moves that fire (a skill not opened fires nothing). */
export function cardTags(content: Content, moves: CardMoves | null): CardTags {
  const out: CardTags = { setsUp: [], paysOff: [] };
  if (!moves) return out;
  const setups = new Set(content.moves.combos.map((c) => c.setup));
  const effects = [...(moves.skill?.open ? moves.skill.effects : []), ...moves.ult.effects];
  for (const e of effects) {
    if (e.needs) {
      if (setups.has(e.needs) && !out.paysOff.includes(e.needs)) out.paysOff.push(e.needs);
    } else if (setups.has(e.kind) && !out.setsUp.includes(e.kind)) out.setsUp.push(e.kind);
  }
  return out;
}

export interface ComboState {
  id: string;
  /** "Mark, then strike". */
  name: string;
  setup: MoveEffectKind;
  /** `active`: a setup and a payoff are both in the team; the others name the missing piece. */
  state: 'active' | 'needs-setup' | 'needs-payoff';
}

/** The combos the team's cards make, whole or half (a combo with neither piece is left out). */
export function teamCombos(content: Content, team: readonly (CardMoves | null)[]): ComboState[] {
  const tags = team.map((m) => cardTags(content, m));
  const out: ComboState[] = [];
  for (const combo of content.moves.combos) {
    const sets = tags.some((t) => t.setsUp.includes(combo.setup));
    const pays = tags.some((t) => t.paysOff.includes(combo.setup));
    if (!sets && !pays) continue;
    out.push({
      id: combo.id,
      name: combo.name,
      setup: combo.setup,
      state: sets && pays ? 'active' : sets ? 'needs-payoff' : 'needs-setup',
    });
  }
  return out;
}

/**
 * A card's faction (DESIGN.md T6 cards belong to factions): the batch of a fighting T6 card, the
 * first batch (Dragon) for one with no `batch`; null for every other card.
 */
export function cardFaction(content: Content, cardId: string): string | null {
  const card = content.cardById.get(cardId);
  if (!card || card.job !== 'fighting' || card.tier !== 'mythic') return null;
  return card.batch ?? content.batches[0]?.id ?? null;
}

export interface BonusCard {
  element: CardElement | null;
  /** The weapon type (`item.kind`). */
  kind: string;
  /** The main direction (a second trait does not count); none on a card without one. */
  direction?: Direction | null;
  /** The faction (a batch id) of a T6 card; none on any other card. */
  faction?: string | null;
}

export interface TeamBonusState {
  /** `element:fire`, `family:sword`, `direction:shielder` or `faction:dragon`. */
  id: string;
  name: string;
  /** Cards of the kind in the team. */
  count: number;
  /** Bonus step reached: 0 (none yet), 2, 3 or 4 cards. */
  step: 0 | 2 | 3 | 4;
  active: boolean;
  stat: Modifier['stat'];
  modifierKind: 'flat' | 'percent';
  /** The value at the step reached (0 when none). */
  value: number;
  /** What it gives: "damage". */
  text: string;
}

function bonusState(
  id: string,
  name: string,
  count: number,
  rule: Content['moves']['teamBonuses']['family'],
): TeamBonusState {
  const step: 0 | 2 | 3 | 4 = count >= 4 ? 4 : count === 3 ? 3 : count === 2 ? 2 : 0;
  const by = { 0: 0, 2: rule.steps.two, 3: rule.steps.three, 4: rule.steps.four };
  return {
    id,
    name,
    count,
    step,
    active: step > 0,
    stat: rule.stat,
    modifierKind: rule.kind,
    value: by[step],
    text: rule.text,
  };
}

/** The team bonuses of a team: one per element, weapon type, direction and faction that has a card in it. */
export function teamBonusesFor(content: Content, cards: readonly BonusCard[]): TeamBonusState[] {
  const rules = content.moves.teamBonuses;
  const out: TeamBonusState[] = [];
  for (const element of Object.keys(rules.element) as CardElement[]) {
    const count = cards.filter((c) => c.element === element).length;
    if (count > 0)
      out.push(
        bonusState(
          `element:${element}`,
          rules.element[element].name,
          count,
          rules.element[element],
        ),
      );
  }
  const kinds = [...new Set(cards.map((c) => c.kind))];
  for (const kind of kinds) {
    const count = cards.filter((c) => c.kind === kind).length;
    out.push(bonusState(`family:${kind}`, rules.family.name, count, rules.family));
  }
  for (const direction of DIRECTIONS) {
    const count = cards.filter((c) => c.direction === direction).length;
    const rule = rules.direction[direction];
    if (count > 0) out.push(bonusState(`direction:${direction}`, rule.name, count, rule));
  }
  for (const [faction, rule] of Object.entries(rules.faction)) {
    const count = cards.filter((c) => c.faction === faction).length;
    if (count > 0) out.push(bonusState(`faction:${faction}`, rule.name, count, rule));
  }
  return out;
}

/** What the screen needs of a loadout: each card's tags, its combos and its bonuses. */
export interface LoadoutSynergy {
  cards: { id: string; tags: CardTags }[];
  combos: ComboState[];
  bonuses: TeamBonusState[];
}

export function loadoutSynergy(state: GameState, content: Content): LoadoutSynergy {
  const ids = loadoutCards(state.cards.loadouts.fighting).filter(
    (id) => state.cards.owned[id] && content.cardById.get(id)?.job === 'fighting',
  );
  const moves = ids.map((id) => cardMoves(content, id, state.cards.owned[id]));
  const bonusCards = ids.map((id) => {
    const card = content.cardById.get(id)!;
    return {
      element: card.element ?? null,
      kind: String(card.item.kind),
      direction: card.job === 'fighting' ? (card.direction ?? null) : null,
      faction: cardFaction(content, id),
    };
  });
  return {
    cards: ids.map((id, i) => ({ id, tags: cardTags(content, moves[i] ?? null) })),
    combos: teamCombos(content, moves),
    bonuses: teamBonusesFor(content, bonusCards),
  };
}

/** The modifiers of the team bonuses now active, read by `collectModifiers` (source kind `bond`). */
export function teamBonusModifiers(state: GameState, content: Content): Modifier[] {
  return loadoutSynergy(state, content)
    .bonuses.filter((b) => b.active)
    .map((b) => ({
      stat: b.stat,
      kind: b.modifierKind,
      value: new Decimal(b.value),
      scope: { job: 'fighting' as const },
      source: { kind: 'bond' as const, id: `team:${b.id}` },
    }));
}
