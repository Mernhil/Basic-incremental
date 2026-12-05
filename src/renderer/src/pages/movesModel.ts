import type { Content, Direction, MoveEffect, MoveEffectKind, PassiveEffect } from '../../../data';
import {
  cardFaction,
  cardMoves,
  cardTags,
  type CardTags,
  collectModifiers,
  Decimal,
  skillUnlockCost,
  tierLabel,
  soloCard,
  type GameState,
  type Modifier,
} from '../../../game';
import { COPY } from '../copy';
import type { CostPart } from '../settings/cost';
import type { DirectionView, FactionView } from './cardsModel';
import { fmt } from '../settings/numberFormat';

/**
 * A card's three attacks as the card screens show them (DESIGN.md §2 Three attacks per card): the
 * normal hit, the skill and the ultimate, each with its name, what it does and its numbers now (the
 * card fighting alone, before team effects), and the Cores that open the skill. Pure; the weapon
 * panel draws it.
 */

export interface AttackRow {
  kind: 'hit' | 'skill' | 'ult' | 'passive';
  /** "Hit", "Skill", "Ultimate", "Passive" (a second trait's: "Trait"). */
  label: string;
  /** The move's name ('' for the hit). */
  name: string;
  /** When it fires and how hard it hits, as one line. */
  text: string;
  /** What its effects do, one line each. */
  effects: string[];
  /** The kind of each effect line, for its icon. */
  effectKinds: MoveEffectKind[];
  /** The whole move in one line, "Mend: heals every card 30% of its health" ('' for the hit). */
  line: string;
  /** Why a skill does not fire yet (its tier has none, or it is not opened), else null. */
  note: string | null;
  /** Open (fires now), locked (a skill slot not opened yet: Cores open it) or none (no slot at this tier). */
  state: 'open' | 'locked' | 'none';
}

export interface SkillUnlockView {
  cost: CostPart[];
  affordable: boolean;
}

export interface MovesView {
  rows: AttackRow[];
  /** Shown while the skill can be opened (owned, a skill slot, not open yet). */
  unlock: SkillUnlockView | null;
  /** What the card sets up and pays off, as words ("Mark"), for its tags. */
  tags: CardTags;
  /** The main direction and the second trait, for the badge; null on a card without one. */
  direction: DirectionView | null;
  trait: DirectionView | null;
  /** The faction of a T6 card, for its line; null on every other card. */
  faction: FactionView | null;
}

/** A card's faction as the screens show it (a T6 card's batch), or null. */
export function factionView(content: Content, cardId: string): FactionView | null {
  const id = cardFaction(content, cardId);
  const rule = id ? content.moves.factions[id] : undefined;
  return id && rule ? { id, name: rule.name, text: rule.theme } : null;
}

/** A direction as the screens show it. */
export function directionView(
  content: Content,
  id: Direction | null | undefined,
): DirectionView | null {
  if (!id) return null;
  const rule = content.moves.directions[id];
  return { id, name: rule.name, text: rule.text };
}

/** What one line of a passive does ("Allies under Rally gain 1 gauge when they crit"). */
export function passiveText(e: PassiveEffect, element: string | null): string {
  const c = COPY.moves;
  if (e.per === 'crit') {
    const n = String(Math.round(e.value * 10) / 10);
    const needs = e.needs ? COPY.synergy.effect[e.needs] : '';
    if (e.on === 'team') return c.passiveCrit(n, needs);
    const who = c.who[e.on];
    return c.passiveCritOn(who.charAt(0).toUpperCase() + who.slice(1), n, needs);
  }
  const effect: MoveEffect = { ...e };
  delete (effect as Partial<PassiveEffect>).per;
  if (e.per === 'always') return effectText({ ...effect, seconds: 0 }, element);
  const text = effectText(effect, element);
  const at = text.indexOf(': ');
  const clause = at >= 0 ? text.slice(at + 2) : text;
  return c.passiveUlt(clause.charAt(0).toLowerCase() + clause.slice(1));
}

/** A share as a percent: whole, or with one decimal below 2% so a small passive does not read 0%. */
const pct = (v: number): string =>
  `${Math.abs(v) < 0.02 ? Math.round(v * 1000) / 10 : Math.round(v * 100)}%`;
const secs = (v: number): string => `${Math.round(v * 10) / 10} s`;

/** What one effect does, in a line. */
export function effectText(e: MoveEffect, element: string | null): string {
  const c = COPY.moves;
  const base = effectBase(e, element);
  const extra = [
    ...(e.when ? [c.when[e.when]] : []),
    ...(e.needs ? [COPY.moves.needs(COPY.synergy.effect[e.needs])] : []),
    ...(e.stacks ? [c.stacks(pct(e.stacks))] : []),
  ];
  return extra.length > 0 ? `${base} (${extra.join(', ')})` : base;
}

function effectBase(e: MoveEffect, element: string | null): string {
  const c = COPY.moves;
  const who = c.who[e.on];
  const lasts =
    e.seconds === undefined ? '' : e.seconds === 0 ? c.wholeFight : c.forSeconds(secs(e.seconds));
  switch (e.kind) {
    case 'wound':
      return c.effect.wound(pct(e.value), lasts);
    case 'expose':
      return c.effect.expose(pct(e.value), lasts);
    case 'weaken':
      return c.effect.weaken(pct(e.value), lasts);
    case 'stagger':
      return c.effect.stagger(secs(e.value));
    case 'mark':
      return c.effect.mark(element ?? '', pct(e.value), lasts);
    case 'execute':
      return c.effect.execute(pct(e.value), pct(e.below ?? 0));
    case 'rally':
      return c.effect.rally(who, pct(e.value), lasts);
    case 'haste':
      return c.effect.haste(who, pct(e.value), lasts);
    case 'focus':
      return e.on === 'self' && (e.seconds ?? 0) <= 1
        ? c.effect.sureCrit
        : c.effect.focus(who, pct(e.value), lasts);
    case 'charge':
      return c.effect.charge(who, String(Math.round(e.value * 10) / 10));
    case 'heal':
      return c.effect.heal(c.healWho[e.on], pct(e.value));
    case 'regen':
      return c.effect.regen(who, pct(e.value), lasts);
    case 'shield':
      return c.effect.shield(who, pct(e.value));
    case 'drain':
      return c.effect.drain(who, pct(e.value));
    case 'ward':
      return c.effect.ward(who, pct(e.value), lasts);
  }
}

/** A move in one line: its name, then what its effects do ("Mend: heals every card 30% of its health"). */
export function moveLine(
  name: string,
  effects: readonly MoveEffect[],
  element: string | null,
): string {
  const parts = effects.map((e) => {
    const text = effectText(e, element);
    const at = text.indexOf(': ');
    const clause = at >= 0 ? text.slice(at + 2) : text;
    return clause.charAt(0).toLowerCase() + clause.slice(1);
  });
  return parts.length > 0 ? `${name}: ${parts.join('; ')}` : name;
}

/** The tier that first has a skill slot, for the note on a card without one. */
function firstSkillTier(content: Content): string {
  const tier = (Object.keys(content.moves.tiers) as (keyof Content['moves']['tiers'])[]).find(
    (t) => content.moves.tiers[t].skill,
  );
  return tier ? tierLabel(tier) : '';
}

export function movesView(
  state: GameState,
  content: Content,
  cardId: string,
  modifiers: readonly Modifier[] = collectModifiers(state, content),
): MovesView | null {
  const card = content.cardById.get(cardId);
  if (!card || card.job !== 'fighting') return null;
  const owned = state.cards.owned[cardId];
  const moves = cardMoves(content, cardId, owned ?? { skillOpen: false }, modifiers);
  if (!moves) return null;
  const solo = owned ? soloCard(state, content, modifiers, cardId) : null;
  const c = COPY.moves;
  const num = (d: Decimal): string => fmt(d);
  const rows: AttackRow[] = [];

  rows.push({
    kind: 'hit',
    label: c.hit,
    name: '',
    text: solo ? c.hitText(num(solo.hit), secs(solo.interval)) : c.hitPlain,
    effects: [],
    effectKinds: [],
    line: '',
    note: null,
    state: 'open',
  });

  if (moves.skill) {
    const s = moves.skill;
    rows.push({
      kind: 'skill',
      label: c.skill,
      name: s.name,
      text: solo
        ? c.skillText(secs(s.every), num(solo.hit.mul(s.strike)))
        : c.skillPlain(secs(s.every), pct(s.strike)),
      effects: s.effects.map((e) => effectText(e, moves.element)),
      effectKinds: s.effects.map((e) => e.kind),
      line: moveLine(s.name, s.effects, moves.element),
      note: s.open ? null : c.closed,
      state: s.open ? 'open' : 'locked',
    });
  } else {
    // no slot at this tier: the name is the skill its direction (or, without one, its kit) gives later
    const kit = moves.direction
      ? content.moves.directions[moves.direction].skill
      : content.moves.kits[moves.kind].skill;
    rows.push({
      kind: 'skill',
      label: c.skill,
      name: kit.name,
      text: '',
      effects: [],
      effectKinds: [],
      line: '',
      note: c.noSlot(firstSkillTier(content)),
      state: 'none',
    });
  }

  const u = moves.ult;
  const hits = solo && solo.fill > 0 ? Math.ceil(solo.size / solo.fill) : null;
  const strike = solo ? solo.signature.mul(u.strike) : new Decimal(0);
  rows.push({
    kind: 'ult',
    label: c.ult,
    name: u.name,
    text:
      u.strike <= 0
        ? hits === null
          ? c.ultSupportPlain
          : c.ultSupport(String(hits))
        : hits === null
          ? c.ultPlain(pct(u.strike))
          : c.ultText(String(hits), num(strike)),
    effects: u.effects.map((e) => effectText(e, moves.element)),
    effectKinds: u.effects.map((e) => e.kind),
    line: moveLine(u.name, u.effects, moves.element),
    note: null,
    state: 'open',
  });

  // the passive lines: the main direction's, then the second trait's (they count without a skill)
  for (const p of moves.passives) {
    const lines = p.effects.map((e) => passiveText(e, moves.element));
    const name = content.moves.directions[p.direction].name;
    rows.push({
      kind: 'passive',
      label: p.trait ? c.trait : c.passive,
      name,
      text: '',
      effects: lines,
      effectKinds: p.effects.map((e) => e.kind),
      line: `${name}: ${lines.join('; ')}`,
      note: null,
      state: 'open',
    });
  }

  let unlock: SkillUnlockView | null = null;
  const cost = skillUnlockCost(content, cardId, collectModifiers(state, content));
  if (owned && moves.skill && !moves.skill.open && cost) {
    const have = state.resources[cost.resource] ?? new Decimal(0);
    unlock = {
      cost: [{ resource: cost.resource, amount: new Decimal(cost.amount) }],
      affordable: have.gte(cost.amount),
    };
  }
  return {
    rows,
    unlock,
    tags: cardTags(content, moves),
    direction: directionView(content, moves.direction),
    trait: directionView(content, card.trait),
    faction: factionView(content, cardId),
  };
}
