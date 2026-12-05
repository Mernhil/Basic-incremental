import type {
  CardElement,
  Content,
  Direction,
  MoveEffect,
  MoveEffectKind,
  MoveTarget,
  PassiveEffect,
  RankTier,
} from '../data';
import {
  collectModifiers,
  computeStat,
  statValue,
  type Modifier,
  type StatContext,
} from './modifiers';
import { Decimal } from './num';
import { cloneState, type GameState, type OwnedCard } from './state';

/**
 * Three attacks per card (DESIGN.md §2 Three attacks per card; moves.json). Every fighting card
 * has its normal hit, a skill on its own timer (damage plus effects; opened once with Cores) and an
 * ultimate on the full gauge (today's signature attack, plus effects). A Wood to Prismatic card is
 * its weapon plus its direction (DESIGN.md Every card has a direction): the weapon type's kit gives
 * the ultimate, the direction the skill and a passive line, both growing with the tier; a second
 * trait adds another direction's passive at a share. A T6 card is weapon, direction, element and
 * faction: its own named moves, its direction's skill and passive on Prismatic's step, its element's
 * and side's layers. An Heirloom has no direction yet: its kit, trigger and chain.
 *
 * The fight deals effects as their average, the way it deals crits (combat.ts `critFactor`): an
 * effect that lasts `seconds` out of every `period` counts for that share of the time, and a one-off
 * (a heal, a shield, a charge, a stagger) counts at its rate. So the fight stays on the play-time
 * clock with no saved timer, and online, offline and any split of time give the same totals. The
 * stage shows each skill and ultimate as it fires (`activeEffects` in duel.ts), for show only.
 */

export type WeaponKit = keyof Content['moves']['kits'];

export interface ResolvedSkill {
  name: string;
  /** Seconds between two skills. */
  every: number;
  /** Its hit, as a multiple of the card's normal hit. */
  strike: number;
  effects: MoveEffect[];
  /** Opened with Cores: only an open skill fires. */
  open: boolean;
}

export interface ResolvedUlt {
  name: string;
  /** Its hit, as a multiple of the signature attack (0: a support ultimate that only heals). */
  strike: number;
  effects: MoveEffect[];
}

/** A direction's passive on one card: the main direction's in full, a second trait's at its share. */
export interface ResolvedPassive {
  direction: Direction;
  /** The second trait's passive (weaker), not the main direction's. */
  trait: boolean;
  effects: PassiveEffect[];
}

export interface CardMoves {
  kind: WeaponKit;
  element: CardElement | null;
  /** The main direction, whose skill and passive the card has; null for a card without one. */
  direction: Direction | null;
  /** The passive lines: they count whether or not the skill is open. */
  passives: ResolvedPassive[];
  /** Null when the card's tier has no skill slot (Wood). */
  skill: ResolvedSkill | null;
  ult: ResolvedUlt;
}

const FIGHTING: StatContext = { job: 'fighting' };
const NO_LEAN = { strike: 1, every: 1, seconds: 1, skillEffect: 1 };

const isTop = (tier: RankTier): boolean => tier === 'mythic' || tier === 'heirloom';

/** Kinds that add up when one move carries them twice; the others keep the stronger and longer. */
const ADDS_UP: readonly MoveEffect['kind'][] = [
  'wound',
  'charge',
  'heal',
  'shield',
  'regen',
  'drain',
  'ward',
];

/** Effects the heal power (moves.json `healPower`) strengthens. */
const HEALING: readonly MoveEffect['kind'][] = ['heal', 'shield', 'regen', 'drain'];

/** Effects the shield power (`move.shieldPower`) strengthens. */
const SHIELDING: readonly MoveEffect['kind'][] = ['shield', 'ward'];

/** The debuffs on the enemy that last a time: `move.debuffSeconds` lengthens these. */
const TIMED_DEBUFFS: readonly MoveEffect['kind'][] = ['wound', 'expose', 'weaken', 'mark'];

/** One move's effects with each kind and target once (its kit, layers and twist merged). */
export function mergeEffects(list: readonly MoveEffect[]): MoveEffect[] {
  const out: MoveEffect[] = [];
  for (const e of list) {
    const same = out.findIndex(
      (x) => x.kind === e.kind && x.on === e.on && x.when === e.when && x.needs === e.needs,
    );
    if (same < 0) {
      out.push({ ...e });
      continue;
    }
    const a = out[same]!;
    const seconds =
      a.seconds === undefined && e.seconds === undefined
        ? undefined
        : a.seconds === 0 || e.seconds === 0
          ? 0
          : Math.max(a.seconds ?? 0, e.seconds ?? 0);
    const below = Math.max(a.below ?? 0, e.below ?? 0);
    out[same] = {
      kind: a.kind,
      on: a.on,
      value: ADDS_UP.includes(a.kind) ? a.value + e.value : Math.max(a.value, e.value),
      ...(seconds !== undefined ? { seconds } : {}),
      ...(below > 0 ? { below } : {}),
      ...(a.when ? { when: a.when } : {}),
      ...(a.needs ? { needs: a.needs } : {}),
      ...(a.stacks || e.stacks ? { stacks: Math.max(a.stacks ?? 0, e.stacks ?? 0) } : {}),
    };
  }
  return out;
}

function scaled(
  list: readonly MoveEffect[],
  value: number,
  seconds: number,
  healPower = 1,
  shieldPower = 1,
  debuffSeconds = 1,
): MoveEffect[] {
  return mergeEffects(list).map((e) => ({
    ...e,
    value:
      e.value *
      value *
      (HEALING.includes(e.kind) ? healPower : 1) *
      (SHIELDING.includes(e.kind) ? shieldPower : 1),
    ...(e.seconds !== undefined && e.seconds > 0
      ? {
          seconds:
            e.seconds *
            seconds *
            (e.on === 'enemy' && TIMED_DEBUFFS.includes(e.kind) ? debuffSeconds : 1),
        }
      : {}),
  }));
}

/**
 * A card's moves as it fights them (`modifiers`: the card's own, through the `move.*` stats), or
 * null for a card that does not fight.
 */
export function cardMoves(
  content: Content,
  cardId: string,
  owned: Pick<OwnedCard, 'skillOpen'> | undefined,
  modifiers: readonly Modifier[] = [],
): CardMoves | null {
  const card = content.cardById.get(cardId);
  if (!card || card.job !== 'fighting') return null;
  const kind = card.item.kind as WeaponKit;
  const kit = content.moves.kits[kind];
  if (!kit) return null;
  const rules = content.moves;
  const tier = rules.tiers[card.tier];
  const top = isTop(card.tier);
  const own = top ? rules.cards[cardId] : undefined;
  const element = top ? (card.element ?? null) : null;
  const lean = own?.lean ? rules.leans[own.lean] : NO_LEAN;
  const stat = (s: Parameters<typeof computeStat>[0], base: number): number =>
    computeStat(s, base, modifiers, FIGHTING).value.toNumber();
  const power = Math.max(0, stat('move.effectPower', 1));
  const lasts = Math.max(0, stat('move.effectSeconds', 1));
  const seconds = tier.seconds * lean.seconds * lasts;
  const heal = Math.max(0, stat('move.healPower', rules.healPower));
  const shield = Math.max(0, stat('move.shieldPower', 1));
  const debuff = Math.max(0, stat('move.debuffSeconds', 1));
  // The ladder (the skill ladder, user 2026-11-28): Wood to Prismatic carry their own step; a
  // T6 or Heirloom card stands on Prismatic's. A T6 card has a direction, whose passive stands
  // where the kit's trigger was; an Heirloom has none yet and keeps its trigger and its chain.
  const stepTier = top ? 'prismatic' : (card.tier as keyof typeof kit.ladder);
  const step = kit.ladder[stepTier];
  // The direction gives the skill (its name, timer, hit and effects by tier); a card without one
  // keeps its kit's.
  const direction = card.direction ?? null;
  const dir = direction ? rules.directions[direction] : null;
  const skillBase = dir ? dir.skill : kit.skill;
  const skillStep = dir ? (stepTier === 'wood' ? [] : dir.ladder[stepTier]) : step.skill;
  const trigger = top && !dir ? kit.trigger : { skill: [], ult: [] };
  const chain = card.tier === 'heirloom' ? kit.chain : { skill: [], ult: [] };

  let skill: ResolvedSkill | null = null;
  if (tier.skill) {
    const layer = element ? rules.elements[element].skill : [];
    skill = {
      name: own?.skill ?? skillBase.name,
      every: Math.max(1, stat('move.skillInterval', skillBase.every * tier.every * lean.every)),
      strike: Math.max(0, stat('move.skillPower', skillBase.strike * tier.strike * lean.strike)),
      effects: scaled(
        [...skillStep, ...trigger.skill, ...chain.skill, ...layer, ...(own?.extra?.skill ?? [])],
        lean.skillEffect * power,
        seconds,
        heal,
        shield,
        debuff,
      ),
      open: owned?.skillOpen === true,
    };
  }

  const sides =
    element === null
      ? []
      : card.tier === 'heirloom'
        ? [...rules.elements[element].mythic, ...rules.elements[element].void]
        : card.side === 'void'
          ? rules.elements[element].void
          : rules.elements[element].mythic;
  const mark: MoveEffect[] =
    element === null
      ? []
      : [{ kind: 'mark', on: 'enemy', value: rules.mark.value, seconds: rules.mark.seconds }];
  const ultEffects = scaled(
    [...step.ult, ...trigger.ult, ...chain.ult, ...mark, ...sides, ...(own?.extra?.ult ?? [])],
    tier.ultEffect * power,
    seconds,
    heal,
    shield,
    debuff,
  );
  const passiveOf = (d: Direction, share: number, trait: boolean): ResolvedPassive => ({
    direction: d,
    trait,
    effects: rules.directions[d].passive.map((e) => ({
      ...e,
      value:
        e.value *
        tier.passive *
        share *
        power *
        (HEALING.includes(e.kind) ? heal : 1) *
        (SHIELDING.includes(e.kind) ? shield : 1),
    })),
  });
  const passives = direction
    ? [
        passiveOf(direction, 1, false),
        ...(card.trait ? [passiveOf(card.trait, rules.traitShare, true)] : []),
      ]
    : [];
  return {
    kind,
    element,
    direction,
    passives,
    skill,
    ult: {
      name: own?.ult ?? kit.ult.name,
      strike: Math.max(0, stat('move.ultPower', kit.ult.strike * tier.strike * lean.strike)),
      effects: ultEffects,
    },
  };
}

// ---- the team ---------------------------------------------------------------------------------

/** Where a heal lands when it fires. */
export type HealTarget = Exclude<MoveTarget, 'enemy' | 'emptiest' | 'row'>;

/** A share of the target's max health healed each time the card's ultimate fires. */
export interface HealShare {
  on: HealTarget;
  share: number;
}

/** One card as the moves need it, before any move counts. */
export interface MoveFighter {
  row: 'front' | 'back';
  interval: number;
  fill: number;
  size: number;
  /** A normal hit, crits at their average. */
  hit: Decimal;
  /** The signature attack's extra damage today (hit x burst power). */
  signature: Decimal;
  maxHealth: Decimal;
  critChance: number;
  critDamage: Decimal;
  element: CardElement | null;
  /** What a Mark of its element gives back of the enemy's resistance, as a share of its damage
   *  (0 when not resisted), for as long as the Mark lasts. */
  resisted: number;
  moves: CardMoves | null;
  /** Gauge points a hit it takes gives, and the hits it takes a second on average (the enemy's
   *  rate times the share of its hits that land on this card). */
  takenFill?: number;
  takenPerSecond?: number;
}

/** The numbers an effect's `when` and `stacks` average with (moves.json). */
export interface MoveRules {
  /** Share of the fight an enemy is below half health. */
  belowHalf: number;
  /** Average growth of a stacking effect, as a share of its `stacks`. */
  stackAverage: number;
  /** Share of the fight a one-off setup (a Shield, a Stagger) counts as up, for a payoff. */
  oneOffSetup?: number;
}

/** What the moves make of one card for the fight. */
export interface MoveOutcome {
  interval: number;
  fill: number;
  hit: Decimal;
  signature: Decimal;
  heals: HealShare[];
  /** Share the enemy's attacks lose while this card stands (Weaken and Stagger). */
  weaken: number;
  /** Seconds between its skills, 0 when it has none open. */
  skillEvery: number;
  /** Share of every enemy hit its Ward takes off, while it lasts on average. */
  ward: number;
}

const critAverage = (chance: number, damage: Decimal): Decimal => damage.sub(1).mul(chance).add(1);

/** The effect kinds that count as a debuff on the enemy. */
const DEBUFFS: readonly MoveEffect['kind'][] = ['wound', 'expose', 'weaken', 'stagger', 'mark'];

/** Share of the time an effect lasting `seconds` out of every `period` is on (0 = the whole fight). */
function uptime(e: MoveEffect, period: number): number {
  if (e.seconds === undefined) return 0;
  if (e.seconds === 0) return 1;
  return Math.min(1, e.seconds / period);
}

/**
 * The moves of the whole team, applied together (the same effect from two cards does not stack:
 * the stronger counts; Wounds and charges add up). Pure: one pass over the cards' own timings.
 */
export function applyMoves(
  cards: readonly MoveFighter[],
  rules: MoveRules = { belowHalf: 0.5, stackAverage: 0.5 },
): MoveOutcome[] {
  const n = cards.length;
  const ultPeriod = cards.map((c) => (c.fill > 0 ? (c.interval * c.size) / c.fill : Infinity));
  const rally = new Array<number>(n).fill(0);
  const haste = new Array<number>(n).fill(0);
  const focus = new Array<number>(n).fill(0);
  const charge = new Array<number>(n).fill(0);
  const wound = new Array<number>(n).fill(0);
  const weaken = new Array<number>(n).fill(0);
  const stagger = new Array<number>(n).fill(0);
  const execute = new Array<number>(n).fill(1);
  const ward = new Array<number>(n).fill(0);
  const sureCrit = new Array<boolean>(n).fill(false);
  // Passives that count the whole fight stand beside the moves' effects: they add to them.
  const passiveRally = new Array<number>(n).fill(0);
  const passiveWard = new Array<number>(n).fill(0);
  const passiveWeaken = new Array<number>(n).fill(0);
  const critFill = new Array<number>(n).fill(0);
  const heals: HealShare[][] = cards.map(() => []);
  const mark = new Map<CardElement, number>();
  const markTime = new Map<CardElement, number>();
  let expose = 0;

  const receivers = (i: number, on: MoveTarget): number[] => {
    const all = cards.map((_, k) => k);
    switch (on) {
      case 'self':
        return [i];
      case 'team':
        return all;
      case 'row':
        return all.filter((k) => cards[k]!.row === cards[i]!.row);
      case 'front':
      case 'back':
        return all.filter((k) => cards[k]!.row === on);
      case 'emptiest': {
        const others = all.filter((k) => k !== i);
        if (others.length === 0) return [i];
        return [others.reduce((a, k) => (ultPeriod[k]! > ultPeriod[a]! ? k : a), others[0]!)];
      }
      case 'lowest': {
        return [all.reduce((a, k) => (cards[k]!.maxHealth.lt(cards[a]!.maxHealth) ? k : a), i)];
      }
      case 'enemy':
        return [];
    }
  };
  const addHeal = (i: number, on: MoveTarget, share: number): void => {
    if (!(share > 0) || on === 'enemy' || on === 'emptiest') return;
    const target: HealTarget = on === 'row' ? cards[i]!.row : on;
    const same = heals[i]!.find((h) => h.on === target);
    if (same) same.share += share;
    else heals[i]!.push({ on: target, share });
  };

  const periodOf = (c: MoveFighter, ult: boolean): number =>
    ult ? (c.fill > 0 ? (c.interval * c.size) / c.fill : Infinity) : (c.moves?.skill?.every ?? 0);
  // How much of the fight the enemy is under a debuff from the team (for effects that wait for one).
  const oneOff = rules.oneOffSetup ?? 0.3;
  // How much of the fight each effect kind is up from the team (a payoff's `needs` waits for it).
  const setupUp = new Map<MoveEffectKind, number>();
  let debuffed = 0;
  cards.forEach((c) => {
    if (!c.moves) return;
    for (const ult of [false, true]) {
      if (!ult && !c.moves.skill?.open) continue;
      const period = periodOf(c, ult);
      if (!Number.isFinite(period) || period <= 0) continue;
      for (const e of ult ? c.moves.ult.effects : (c.moves.skill?.effects ?? [])) {
        if (!e.needs) {
          const up = e.seconds === undefined ? oneOff : uptime(e, period);
          setupUp.set(e.kind, Math.max(setupUp.get(e.kind) ?? 0, up));
        }
        if (e.on === 'enemy' && DEBUFFS.includes(e.kind) && !e.when) {
          debuffed = Math.max(debuffed, e.kind === 'stagger' ? 0.3 : uptime(e, period));
        }
      }
    }
  });
  const conditionShare = (c: MoveEffect['when'], i: number): number => {
    switch (c) {
      case undefined:
        return 1;
      case 'debuffed':
        return debuffed;
      case 'below-half':
        return rules.belowHalf;
      default:
        return cards[i]!.row === c ? 1 : 0;
    }
  };

  cards.forEach((c, i) => {
    const m = c.moves;
    if (!m) return;
    const events: { effects: MoveEffect[]; period: number; ult: boolean; strike: Decimal }[] = [];
    if (m.skill?.open) {
      events.push({
        effects: m.skill.effects,
        period: m.skill.every,
        ult: false,
        strike: c.hit.mul(m.skill.strike),
      });
    }
    // A passive that rides the ultimate lands with it, beside the weapon's own effects.
    const riding = m.passives.flatMap((p) => p.effects.filter((e) => e.per === 'ult'));
    events.push({
      effects: [...m.ult.effects, ...riding],
      period: ultPeriod[i]!,
      ult: true,
      strike: c.signature.mul(m.ult.strike),
    });
    for (const ev of events) {
      if (!Number.isFinite(ev.period) || ev.period <= 0) continue;
      // A skill's heals land with the card's ultimates, as many as fit (the fight heals on them).
      const perUlt = ev.ult ? 1 : Number.isFinite(ultPeriod[i]!) ? ultPeriod[i]! / ev.period : 0;
      for (const src of ev.effects) {
        // A condition scales the effect by how often it holds, a stack by its average growth.
        const e: MoveEffect = {
          ...src,
          value:
            src.value *
            conditionShare(src.when, i) *
            (src.needs ? (setupUp.get(src.needs) ?? 0) : 1) *
            (1 + (src.stacks ?? 0) * rules.stackAverage),
        };
        const u = uptime(e, ev.period);
        const part = e.value * u;
        switch (e.kind) {
          case 'rally':
            for (const r of receivers(i, e.on)) rally[r] = Math.max(rally[r]!, part);
            break;
          case 'haste':
            for (const r of receivers(i, e.on)) haste[r] = Math.max(haste[r]!, part);
            break;
          case 'focus':
            if (ev.ult && e.on === 'self' && (e.seconds ?? 0) <= 1) sureCrit[i] = true;
            else for (const r of receivers(i, e.on)) focus[r] = Math.max(focus[r]!, part);
            break;
          case 'expose':
            expose = Math.max(expose, part);
            break;
          case 'weaken':
            weaken[i] = Math.max(weaken[i]!, part);
            break;
          case 'stagger':
            stagger[i] = Math.max(stagger[i]!, e.value / (ev.period + e.value));
            break;
          case 'mark':
            if (m.element) {
              mark.set(m.element, Math.max(mark.get(m.element) ?? 0, part));
              markTime.set(m.element, Math.max(markTime.get(m.element) ?? 0, u));
            }
            break;
          case 'wound': {
            const lasts = e.seconds === undefined || e.seconds === 0 ? ev.period : e.seconds;
            wound[i] = wound[i]! + (e.value * Math.min(lasts, ev.period)) / ev.period;
            break;
          }
          case 'execute':
            if (ev.ult) execute[i] = execute[i]! * (1 + e.value * (e.below ?? 0));
            break;
          case 'charge':
            for (const r of receivers(i, e.on)) charge[r] = charge[r]! + e.value / ev.period;
            break;
          case 'ward':
            for (const r of receivers(i, e.on)) ward[r] = Math.max(ward[r]!, part);
            break;
          case 'heal':
          case 'shield':
            addHeal(i, e.on, e.value * perUlt);
            break;
          case 'regen': {
            const lasts = e.seconds === undefined || e.seconds === 0 ? ev.period : e.seconds;
            addHeal(i, e.on, e.value * lasts * perUlt);
            break;
          }
          case 'drain': {
            if (c.maxHealth.lte(0)) break;
            const share = ev.strike.mul(e.value).div(c.maxHealth).toNumber();
            addHeal(i, e.on, Math.min(1, share) * perUlt);
            break;
          }
        }
      }
    }
  });

  // The passives that do not ride a move (a passive sets up no combo and is no debuff for a
  // condition): the whole fight, or on each crit of the cards they land on.
  cards.forEach((c, i) => {
    for (const p of c.moves?.passives ?? []) {
      for (const e of p.effects) {
        if (e.per === 'ult') continue;
        const value =
          e.value * conditionShare(e.when, i) * (e.needs ? (setupUp.get(e.needs) ?? 0) : 1);
        if (!(value > 0)) continue;
        const to = receivers(i, e.on);
        if (e.per === 'crit') {
          // Gauge on a crit: each receiver gains it as often as it crits.
          for (const r of to)
            critFill[r] = critFill[r]! + value * Math.min(1, cards[r]!.critChance + focus[r]!);
          continue;
        }
        switch (e.kind) {
          case 'rally':
            for (const r of to) passiveRally[r] = Math.max(passiveRally[r]!, value);
            break;
          case 'ward':
            for (const r of to) passiveWard[r] = Math.max(passiveWard[r]!, value);
            break;
          case 'weaken':
            passiveWeaken[i] = Math.max(passiveWeaken[i]!, value);
            break;
          case 'regen':
            // So much a second, paid with the card's ultimates like every heal.
            if (Number.isFinite(ultPeriod[i]!)) addHeal(i, e.on, value * ultPeriod[i]!);
            break;
        }
      }
    }
  });

  return cards.map((c, i): MoveOutcome => {
    const m = c.moves;
    const markUp = c.element ? (mark.get(c.element) ?? 0) : 0;
    const marked = c.element ? (markTime.get(c.element) ?? 0) : 0;
    const dmg =
      (1 + rally[i]!) *
      (1 + passiveRally[i]!) *
      (1 + expose) *
      (1 + markUp) *
      (1 + c.resisted * marked);
    const old = critAverage(c.critChance, c.critDamage);
    const crit = critAverage(Math.min(1, c.critChance + focus[i]!), c.critDamage).div(old);
    const interval = c.interval / (1 + haste[i]!);
    const skillDps = m?.skill?.open ? c.hit.mul(m.skill.strike / m.skill.every) : new Decimal(0);
    const woundDps = c.hit.mul(wound[i]!);
    const hit = c.hit.mul(crit).add(skillDps.mul(crit).add(woundDps).mul(interval)).mul(dmg);
    const ultCrit = sureCrit[i] ? c.critDamage.div(old) : crit;
    const signature = c.signature
      .mul(m ? m.ult.strike : 1)
      .mul(execute[i]!)
      .mul(ultCrit)
      .mul(dmg);
    return {
      interval,
      fill:
        c.fill +
        charge[i]! * interval +
        critFill[i]! +
        (c.takenFill ?? 0) * (c.takenPerSecond ?? 0) * interval,
      hit,
      signature,
      heals: heals[i]!,
      weaken: 1 - (1 - weaken[i]!) * (1 - stagger[i]!) * (1 - passiveWeaken[i]!),
      skillEvery: m?.skill?.open ? m.skill.every : 0,
      ward: Math.min(0.9, 1 - (1 - ward[i]!) * (1 - passiveWard[i]!)),
    };
  });
}

// ---- opening a skill --------------------------------------------------------------------------

/** The Cores that open a card's skill, or null when its tier has no skill slot. */
export function skillUnlockCost(
  content: Content,
  cardId: string,
  modifiers: readonly Modifier[] = [],
): { resource: string; amount: number } | null {
  const card = content.cardById.get(cardId);
  if (!card || card.job !== 'fighting' || !content.moves.tiers[card.tier].skill) return null;
  const base = content.moves.unlock[card.tier];
  if (!base) return null;
  // Faster skill unlocks (Starlight shop) lowers the price, never below 1 Core.
  const amount = Math.max(
    1,
    Math.round(statValue('moves.unlockCost', base.amount, modifiers).toNumber()),
  );
  return { resource: base.resource, amount: Math.min(base.amount, amount) };
}

export type SkillOpenFailure = 'not-owned' | 'no-skill' | 'open' | 'cost';
export type SkillOpenResult =
  { ok: true; state: GameState } | { ok: false; reason: SkillOpenFailure };

/** Opens a card's skill with the Cores of its tier, once (DESIGN.md §2 Three attacks per card). */
export function openCardSkill(state: GameState, content: Content, cardId: string): SkillOpenResult {
  const owned = state.cards.owned[cardId];
  if (!owned) return { ok: false, reason: 'not-owned' };
  const cost = skillUnlockCost(content, cardId, collectModifiers(state, content));
  if (!cost) return { ok: false, reason: 'no-skill' };
  if (owned.skillOpen) return { ok: false, reason: 'open' };
  const have = state.resources[cost.resource] ?? new Decimal(0);
  if (have.lt(cost.amount)) return { ok: false, reason: 'cost' };
  const next = cloneState(state);
  next.resources[cost.resource] = have.sub(cost.amount);
  next.cards.owned[cardId] = { ...owned, skillOpen: true };
  return { ok: true, state: next };
}

/** The effect kinds a card's moves can put on the fight, for labels. */
export const EFFECT_WORDS: Readonly<Record<MoveEffectKind, string>> = {
  wound: 'Wound',
  expose: 'Exposed',
  weaken: 'Weakened',
  stagger: 'Staggered',
  mark: 'Marked',
  execute: 'Execute',
  rally: 'Rally',
  haste: 'Haste',
  focus: 'Focus',
  charge: 'Charge',
  heal: 'Heal',
  regen: 'Regen',
  shield: 'Shield',
  drain: 'Drain',
  ward: 'Ward',
};

/** Effects that work against the enemy; every other kind is a buff on the card (DESIGN.md §2 Animations for buffs and debuffs). */
const DEBUFF_LOOK: readonly MoveEffectKind[] = [
  'wound',
  'expose',
  'weaken',
  'stagger',
  'mark',
  'execute',
];

/** Whether an effect kind shows as a buff or a debuff. */
export function effectSide(kind: MoveEffectKind): 'buff' | 'debuff' {
  return DEBUFF_LOOK.includes(kind) ? 'debuff' : 'buff';
}

export interface EffectChip {
  kind: MoveEffectKind;
  word: string;
  side: 'buff' | 'debuff';
}

/** One chip per effect kind for the stage: its word and side, buffs before debuffs. */
export function effectChips(kinds: readonly MoveEffectKind[]): EffectChip[] {
  const chips = kinds.map((kind) => ({ kind, word: EFFECT_WORDS[kind], side: effectSide(kind) }));
  return [...chips.filter((c) => c.side === 'buff'), ...chips.filter((c) => c.side === 'debuff')];
}
