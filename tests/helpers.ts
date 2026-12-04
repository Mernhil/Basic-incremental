import { loadContent, type Content } from '../src/data';
import kitEffectsBefore from './fixtures/kitEffectsBeforeFightRework.json';
import {
  createInitialState,
  Decimal,
  emptyCardLoadout,
  initialProgress,
  newOwnedCard,
  stageFloors,
  stageKey,
  STAR_DIFFICULTIES,
  V29_SCALE,
  type GameState,
} from '../src/game';

/**
 * The bundled content with the trees' and mines' base rates pinned to the round numbers the rule
 * tests count in (Oak 1, Copper Quarry 0.5 a second ...). The shipped rates are tuning, retuned
 * with the sim (DESIGN.md §14); the level, milestone and burst rules do not depend on them.
 */
function pinProductionRates(bundled: Content): Content {
  const rates: Record<string, string> = {
    oak: '1',
    ironbark: '0.5',
    moonwillow: '0.25',
    copper_quarry: '0.5',
    iron_deeps: '0.25',
    crystal_grotto: '0.1',
  };
  const pin = <T extends { id: string; baseRate: Decimal }>(list: T[]): T[] =>
    list.map((p) => ({ ...p, baseRate: new Decimal(rates[p.id] ?? p.baseRate) }));
  const trees = pin(bundled.trees);
  const mines = pin(bundled.mines);
  return {
    ...bundled,
    trees,
    treeById: new Map(trees.map((t) => [t.id, t])),
    mines,
    mineById: new Map(mines.map((m) => [m.id, m])),
  };
}

/** The star bar already asks one whole copy per star at every tier (DESIGN.md §5 One copy a star). */
function pinStarBar(bundled: Content): Content {
  return bundled;
}

/**
 * Stage stars (DESIGN.md §6) with no damage, loot or chests: rule tests that count exact damage,
 * drops and crystals are not moved by the star levels their kills reach. Star tests use the real
 * numbers.
 */
export function neutralStars(base: Content): Content {
  const stageStars = {
    ...base.combat.stageStars,
    lootPerLevel: 0,
    chests: { ...base.combat.stageStars.chests, rewards: [] },
  };
  const difficultyLoot = { normal: 0, hard: 0, nightmare: 0, endless: 0 };
  return { ...base, combat: { ...base.combat, stageStars, difficultyLoot } };
}

/**
 * Every stage of every dungeon at the star level that opens its overflow switch, with the switch
 * on (DESIGN.md §6 Overflow): leftover damage from a kill carries on everywhere. Mutates and
 * returns `state`. Use it with `neutralStars` content so the stars add nothing else.
 */
export function withOverflow(state: GameState, base: Content): GameState {
  for (const dungeon of base.dungeons) {
    for (const difficulty of STAR_DIFFICULTIES) {
      for (const floor of stageFloors(base, dungeon)) {
        const key = stageKey(dungeon.id, difficulty, floor);
        state.combat.overflow[key] = true;
      }
    }
  }
  return state;
}

/**
 * Every dungeon pinned to one floor: its boss (DESIGN.md §6 Dungeon floors). The boss rule tests
 * (damage, drops, knockouts, medals) then fight the boss from the first second, as they did
 * before floors, and tuning the floor counts does not move them. Floor tests use `floorsContent`.
 */
function pinOneFloor(bundled: Content): Content {
  const dungeons = bundled.dungeons.map((d) => ({ ...d, floors: 1 }));
  return { ...bundled, dungeons, dungeonById: new Map(dungeons.map((d) => [d.id, d])) };
}

/**
 * Elements (DESIGN.md §6) switched off: rule tests count exact damage and output with the starter
 * cards, which would otherwise get the weakness and matching-worker bonuses. Element tests use
 * the real `loadContent()`.
 */
function pinNoElements(bundled: Content): Content {
  const zero = new Decimal(0);
  const elements = { weakness: zero, resistance: zero, supportBonus: zero, production: zero };
  return { ...bundled, combat: { ...bundled.combat, elements } };
}

/**
 * The fight rework's numbers (DESIGN.md §2 Fights last and matter) switched off: enemies keep their
 * HP and pay, nothing blocks a hit and a hit taken fills no gauge, so rule tests count exact
 * damage. The fight-rework tests use the real `loadContent()`.
 */
function pinNoFightRework(bundled: Content): Content {
  const one = { wave: 1, miniboss: 1, boss: 1 };
  const fight = {
    ...bundled.combat.fight,
    takenFill: 0,
    enemyReduction: { wave: 0, miniboss: 0, boss: 0 },
    hpScale: one,
    rewardScale: one,
  };
  const reduction = {
    ...bundled.cardRules.reduction,
    role: { tank: 0, dps: 0, support: 0 },
  };
  // The moves are what they were before the rework: one effect on the skill from Bronze, one on
  // the ultimate from Silver (a support's heal at every tier), no trigger, no chain, no stronger
  // hit or heal. The ladder tests use the real `loadContent()`.
  const none = { skill: [], ult: [] };
  const kits = Object.fromEntries(
    Object.entries(bundled.moves.kits).map(([k, kit]) => {
      const old = kitEffectsBefore[k as keyof typeof kitEffectsBefore];
      const support = kit.ult.strike === 0;
      const at = (
        skill: boolean,
        ult: boolean,
      ): Content['moves']['kits']['sword']['ladder']['wood'] => ({
        skill: skill ? (old.skill as never) : [],
        ult: ult || support ? (old.ult as never) : [],
      });
      const ladder = {
        wood: at(false, false),
        bronze: at(true, false),
        silver: at(true, true),
        gold: at(true, true),
        prismatic: at(true, true),
      };
      return [k, { ...kit, ladder, trigger: none, chain: none }];
    }),
  ) as unknown as Content['moves']['kits'];
  const tiers = Object.fromEntries(
    Object.entries(bundled.moves.tiers).map(([t, v]) => [t, { ...v, strike: 1 }]),
  ) as unknown as Content['moves']['tiers'];
  // No directions (card directions, 2026-12-04): every card fights its weapon type's kit, so the
  // rule tests keep their numbers. The direction tests use the real `loadContent()`.
  const cards = bundled.cards.map((c) => {
    if (c.job !== 'fighting') return c;
    const rest = { ...c };
    delete rest.direction;
    delete rest.trait;
    return rest;
  });
  return {
    ...bundled,
    cards,
    cardById: new Map(cards.map((c) => [c.id, c])),
    combat: {
      ...bundled.combat,
      fight,
      challenge: {
        ...bundled.combat.challenge,
        timerSeconds: { wave: 30, miniboss: 45, boss: 60 },
      },
    },
    cardRules: { ...bundled.cardRules, reduction },
    moves: { ...bundled.moves, kits, tiers, healPower: 1 },
  };
}

/**
 * The numbers the rule tests were written against, pinned so the balance run (DESIGN.md §14) can
 * tune them without moving those tests: the Mossy Cellar's boss (12,900 HP, 15 damage every 3 s,
 * purses of 1,000 to 1,500), the wave and mini-boss shares of the floors, Hard and Nightmare at a thousand times the tier below (purses half as
 * much again a tier), the card XP curve from 10 XP, base stats stepping by tier as card effects do, a Common card's base damage of 200 and health of 100 (the other rarities keep the shipped ratios to it) and a worker's XP of 1 a log and 2 an ore. Balance tests read the shipped numbers from `loadContent()`.
 */
function pinRuleNumbers(bundled: Content): Content {
  const dungeons = bundled.dungeons.map((d) =>
    d.id === 'mossy_cellar'
      ? {
          ...d,
          boss: {
            ...d.boss,
            hp: new Decimal(12_900),
            attack: { damage: new Decimal(15), intervalSeconds: 3 },
          },
          drops: {
            ...d.drops,
            currencies: d.drops.currencies.map((c) =>
              c.resource === 'money' ? { ...c, min: 1000, max: 1500 } : c,
            ),
          },
        }
      : d,
  );
  // The floor shares of table update balance pass 2: a run of more than ENEMY_DROP_ROLLS kills is
  // paid at its average, so the split tests count on these waves staying few enough per span.
  const floors = {
    ...bundled.combat.floors,
    waveHpShare: 0.08,
    waveAttackShare: 0.5,
    miniBossHpShare: 0.6,
    miniBossAttackShare: 0.55,
  };
  const power = {
    ...bundled.cardRules.power,
    statTier: bundled.cardRules.power.tier,
    fresh: {
      tier: bundled.cardRules.power.fresh.tier,
      statTier: bundled.cardRules.power.fresh.tier,
    },
  };
  const xpCurve = { ...bundled.cardRules.xpCurve, base: new Decimal(10) };
  const scaled = <T extends Record<string, Decimal>>(stats: T, common: number): T =>
    Object.fromEntries(
      Object.entries(stats).map(([r, v]) => [
        r,
        r === 'wood' ? new Decimal(common) : v.div(stats['wood']!).mul(common),
      ]),
    ) as T;
  const baseDamage = scaled(bundled.cardRules.baseDamage, 200);
  const health = scaled(bundled.cardRules.health, 100);
  const xp = {
    ...bundled.cardRules.xp,
    perUnit: { logging: new Decimal(1), mining: new Decimal(2) },
  };
  const difficulties = {
    hard: { ...bundled.combat.difficulties.hard, hp: 1000, attack: 1000, purse: 1500 },
    nightmare: { ...bundled.combat.difficulties.nightmare, hp: 1e6, attack: 1e6, purse: 2.25e6 },
  };
  return {
    ...bundled,
    dungeons,
    dungeonById: new Map(dungeons.map((d) => [d.id, d])),
    cardRules: { ...bundled.cardRules, power, xpCurve, baseDamage, health, xp },
    combat: { ...bundled.combat, difficulties, floors },
  };
}

/** The pinned content with the shipped floors of every dungeon back in. */
export const floorsContent: Content = pinRuleNumbers(
  pinNoFightRework(
    pinNoElements(pinStarBar(pinProductionRates(loadContent({ uiLooksVaulted: false })))),
  ),
);

export const content: Content = pinOneFloor(floorsContent);

/**
 * Scrolls per "pull unit": rule tests count scrolls in units of a tenth of a Card Portal pull
 * (10 a pull, 100 a 10-pull), so a retune of the portal prices does not move them.
 */
export const CRYSTAL_UNIT =
  content.portals.find((p) => p.id === 'card_portal')!.cost.single.toNumber() / 10;

/**
 * The bundled content with crits (DESIGN.md §6), level milestones (11.12) and mastery
 * bonuses (16, E2 and E3; tiers still settle) switched off, so rule tests can set an exact
 * damage (`withDps`) and check exact totals. Crit, milestone and mastery tests use
 * the real `content`.
 */
export const plainContent: Content = {
  ...content,
  progression: {
    ...content.progression,
    gemMastery: { ...content.progression.gemMastery, perTier: [] },
    trialMastery: { ...content.progression.trialMastery, perTier: [] },
  },
  combat: {
    ...neutralStars(content).combat,
    crit: { chance: 0, damage: new Decimal(1) },
  },
};

/**
 * The same content with the Common base damage set to `dps`: a fresh game (Ember Squire, Bronze
 * ★1 Lv 1, leading) then deals exactly `dps` per second, and so does a bare-handed one (the unarmed
 * damage is set to it too). Rule tests use it where they need an exact damage; the rarity ratios stay as they are.
 */
/** What the fresh game's Ember Squire deals per second at Common base damage `common`: its own
 *  team bonus (+4% damage) counts for the team it is in, itself included (DESIGN.md §5 Loadouts). */
export function freshDamage(
  common: Decimal | number | string,
  base: Content = plainContent,
): Decimal {
  const squire = base.cardById.get('ember_squire');
  const percent =
    squire?.job === 'fighting'
      ? squire.teamBonus.modifiers
          .filter((m) => m.stat === 'combat.damage' && m.kind === 'percent')
          .reduce((sum, m) => sum.add(m.value), new Decimal(0))
      : new Decimal(0);
  return new Decimal(common).mul(percent.div(100).add(1));
}

export function withDps(dps: Decimal | number | string, base: Content = plainContent): Content {
  // the fresh game's Squire then deals exactly `dps` with its own team bonus counted
  // (a hair over, so a hit sized to exactly one boss never lands a rounding error short)
  const wood = new Decimal(dps).div(freshDamage(1, base)).mul('1.000000000001');
  const baseDamage = Object.fromEntries(
    Object.keys(base.cardRules.baseDamage).map((tier) => [
      tier,
      // the Wood value exactly (a ratio of 1 can come back as 0.999… in floating point)
      tier === 'wood'
        ? wood
        : wood.mul(
            base.cardRules.baseDamage[tier as keyof typeof base.cardRules.baseDamage].div(
              base.cardRules.baseDamage.wood,
            ),
          ),
    ]),
  ) as Content['cardRules']['baseDamage'];
  return {
    ...base,
    cardRules: { ...base.cardRules, baseDamage },
    combat: { ...base.combat, unarmedDamage: new Decimal(dps) },
  };
}

/**
 * A new game for rule tests: every achievement counts as already unlocked, so their rewards
 * never change the exact totals those tests check, and auto-challenge is off in every dungeon, so
 * a fight stays on its floor unless the test starts a Challenge (`withAutoChallenge` turns it back
 * on). Achievement tests and the Challenge tests of a new game use `newGame()`.
 */
export function freshState(): GameState {
  const state = createInitialState(content);
  for (const a of content.achievements) state.achievements[a.id] = 0;
  return withAutoChallenge(state, false);
}

/** The state with every dungeon's auto-challenge switch set to `on` (changed in place). */
export function withAutoChallenge(state: GameState, on: boolean): GameState {
  for (const d of content.dungeons) {
    const progress = (state.combat.floors[d.id] ??= initialProgress());
    progress.autoChallenge = on;
  }
  return state;
}

/** A brand-new game exactly as the player starts it (nothing unlocked). */
export function newGame(): GameState {
  return createInitialState(content);
}

/** A new game with an empty fighting loadout and no workers: no card effects or level-ups, for
 *  exact rate maths. */
export function bareState(): GameState {
  const state = freshState();
  state.cards.loadouts.fighting = emptyCardLoadout();
  // the first slot of each place is placed on its first node, with no card on it
  state.camp.forest = [{ material: 'oak', card: null }];
  state.camp.cave = [{ material: 'copper_quarry', card: null }];
  return state;
}

/**
 * The content where farming gives cards no XP, so a farming card never levels up in the middle of a
 * run and the output of a slot stays exactly its rate (rule tests count exact output).
 */
export function noFarmXp(base: Content): Content {
  const xp = { ...base.cardRules.xp, perUnit: { logging: new Decimal(0), mining: new Decimal(0) } };
  return { ...base, cardRules: { ...base.cardRules, xp } };
}

/**
 * The state with a power-1 axe card on the first forest slot (Oak) and a power-1 pickaxe card on
 * the first cave slot (Copper Quarry): with the pinned rates, Oak makes 1 a second and Copper 0.5.
 */
export function withFarmers(state: GameState): GameState {
  state.cards.owned['apprentice_feller'] = newOwnedCard();
  state.cards.owned['cave_digger'] = newOwnedCard();
  state.camp.forest = [{ material: 'oak', card: 'apprentice_feller' }];
  state.camp.cave = [{ material: 'copper_quarry', card: 'cave_digger' }];
  return state;
}

/** Always returns the same value; handy for forcing drop/no-drop. */
export const constantRng = (value: number) => () => value;

/**
 * The same content with one dungeon's boss attack set to `damage` every `intervalSeconds`: rule
 * tests that time knockouts pin the boss they use, so tuning the dungeon data does not move them.
 */
export function withBossAttack(
  base: Content,
  dungeonId: string,
  damage: Decimal | number | string,
  intervalSeconds: number,
): Content {
  const dungeons = base.dungeons.map((d) =>
    d.id === dungeonId
      ? {
          ...d,
          boss: { ...d.boss, attack: { damage: new Decimal(damage), intervalSeconds } },
        }
      : d,
  );
  return { ...base, dungeons, dungeonById: new Map(dungeons.map((d) => [d.id, d])) };
}

/**
 * The same content with one dungeon's boss HP set to `hp`: rule tests that need a fight with no
 * kill (or a kill at an exact time) pin the boss they use, so tuning the HP does not move them.
 */
export function withBossHp(
  base: Content,
  dungeonId: string,
  hp: Decimal | number | string,
): Content {
  const dungeons = base.dungeons.map((d) =>
    d.id === dungeonId ? { ...d, boss: { ...d.boss, hp: new Decimal(hp) } } : d,
  );
  return { ...base, dungeons, dungeonById: new Map(dungeons.map((d) => [d.id, d])) };
}

/**
 * The same content where only account levels give skill points: `freshState` counts every
 * achievement as unlocked, and each would give a point (DESIGN.md §10), so exact skill point tests
 * use this.
 */
export function levelPointsOnly(base: Content = content): Content {
  return {
    ...base,
    account: { ...base.account, levels: { ...base.account.levels, pointsPerAchievement: 0 } },
  };
}

/**
 * An amount of a save older than format 29 as the readable-numbers update moves it (DESIGN.md §14
 * Readable numbers, `V29_SCALE`): Money through the level-price map, gems through the gem map,
 * anything else as it was. Old-save tests compare what they load with this.
 */
export function toV29(resource: string, amount: number): number {
  if (amount <= 0) return 0;
  if (resource === 'money')
    return amount < 1
      ? amount * V29_SCALE.moneyFactor
      : V29_SCALE.moneyFactor * Math.pow(amount, V29_SCALE.k);
  if (resource.endsWith('_gem'))
    return V29_SCALE.gemAnchor * Math.pow(amount / V29_SCALE.gemAnchor, V29_SCALE.gem);
  return amount;
}

/** Opens the first Ascension: Frostspire Vault is cleared (DESIGN.md Ascension). */
export function openAscension<T extends GameState>(state: T): T {
  if (!state.clearedDungeons.includes('frostspire_vault')) {
    state.clearedDungeons.push('frostspire_vault');
  }
  return state;
}
