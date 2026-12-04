import accountJson from '../data/content/account.json';
import webJson from '../data/content/web.json';
import { Decimal, isDecimalString } from './num';
import { SaveError } from './saveError';
import { farmableDungeon, fillTeam } from './migrationTeam';

/** Upgrades the state payload from version N to N + 1. Must not mutate its input. */
export type MigrationStep = (state: Record<string, unknown>) => Record<string, unknown>;

/** Keyed by the version a step upgrades FROM: `{ 1: v1ToV2 }` turns a v1 payload into v2. */
export type MigrationTable = Record<number, MigrationStep>;

/**
 * The real migrations. Whenever the save format changes: bump CURRENT_SAVE_VERSION and add a
 * step here keyed by the previous version.
 */
export const MIGRATIONS: MigrationTable = {
  /** v1 -> v2: cosmetics (equipped loadout and owned items) were added. Start empty; starters
   *  are filled in when the save is read. */
  1: (state) => ({ ...state, cosmetics: { loadout: { slots: {}, cards: {} }, owned: {} } }),
  2: v2ToV3,
  3: v3ToV4,
  4: v4ToV5,
  5: v5ToV6,
  6: v6ToV7,
  7: v7ToV8,
  /** v8 -> v9: summon portals (DESIGN.md §7). No pulls have been made yet, so every pity counter
   *  starts at 0. */
  8: (state) => ({ ...state, portals: {} }),
  /** v9 -> v10: Ascension (DESIGN.md §9). Nobody has ascended yet, so the run started with the
   *  save: every gem harvested so far counts toward the first Starlight. */
  9: (state) => ({
    ...state,
    prestige: { runStart: {}, shop: {}, starlightEarned: '0' },
  }),
  10: v10ToV11,
  /** v11 -> v12: achievements and the shard shop (DESIGN.md §10). Nothing is unlocked yet; the
   *  next tick unlocks whatever the save already earned. No offline session was recorded. */
  11: (state) => ({
    ...state,
    stats: { ...(isRecord(state['stats']) ? state['stats'] : {}), longestOfflineMs: 0 },
    achievements: {},
    shardShop: {},
  }),
  12: v12ToV13,
  13: v13ToV14,
  14: v14ToV15,
  15: v15ToV16,
  16: v16ToV17,
  17: v17ToV18,
  18: v18ToV19,
  /** v19 -> v20: weapon skins (weaponSkins.json). Nothing is equipped: every weapon is unskinned. */
  19: (state) => ({ ...state, weaponSkins: {} }),
  /** v20 -> v21: owned legacy weapon skins (Legacy Gate). None owned. */
  20: (state) => ({ ...state, legacySkins: [] }),
  /** v21 -> v22: the weapon base (DESIGN.md §5, §8): tiers Wood to Mythic/Void, Unique renamed
   *  Heirloom, the 11 item types and the picked legacy skins. */
  21: v21ToV22,
  /** v22 -> v23: crystals repriced (DESIGN.md §7 Rarer summons): a pull costs 30 times the crystals
   *  it did, so the Summon and Glamour Crystals held are multiplied by 30 and keep their worth. */
  22: v22ToV23,
  /** v23 -> v24: dungeon floors (DESIGN.md §6 Dungeon floors, Clearing, Difficulty tiers). */
  23: v23ToV24,
  /** v24 -> v25: replay Normal first, and training levels (DESIGN.md §6). */
  24: v24ToV25,
  /** v25 -> v26: the balance update (DESIGN.md §4 to §10): workers, stage stars and the rest. */
  25: v25ToV26,
  /** v26 -> v27: the table update (0.7.0): stage battles, the card duel, scrolls and the rest. */
  26: v26ToV27,
  /** v27 -> v28: the cosmetics review (0.7.3): the attack slot, every finish, tick and number item,
   *  the Prism Pointer and three bow skins are gone; owned ones are refunded. */
  27: v27ToV28,
  /** v28 -> v29: readable numbers (0.7.6): Money, gems, lifetime totals, depth progress and
   *  account XP move to the new scale; the fight in progress starts fresh. */
  28: v28ToV29,
  /** v29 -> v30: Heirlooms leave the ladder (0.8.0): a card at the Heirloom tier goes back to its
   *  Mythic or Void tier at ★6; its Heirloom becomes its own card when the save is read. */
  29: v29ToV30,
  /** v30 -> v31: the Castle Stone shell (0.8.1): Castle Stone is the starter table and Plum Pixel an
   *  owned one; a save that wore Plum Pixel explicitly shows the new starter (the slot is cleared). */
  30: v30ToV31,
  /** v31 -> v32: the Dragon batch (DESIGN.md §5 Heirlooms): 22 Heirlooms become 11, one per type; a
   *  save that owns a removed one gets its type's kept one (repeats become shards). */
  31: v31ToV32,
  /** v32 -> v33: card skins (DESIGN.md §8): the skin chosen per weapon type becomes a choice on every
   *  owned card of that type, so each card looks as it did; the per-type choice is dropped. */
  32: v32ToV33,
  /** v33 -> v34: quests (DESIGN.md §10 Quests). Nothing is done yet; reading the save marks every
   *  quest the state already meets as done and waiting to be claimed, never as claimed. */
  33: (state) => ({ ...state, quests: {} }),
  34: v34ToV35,
  /** v35 -> v36: milestone picks (DESIGN.md §4): the upgrade shelf is gone; every shelf upgrade
   *  owned pays its Money back, and no milestone is picked yet. */
  35: v35ToV36,
  /** v36 -> v37: Carved Oak becomes the starter table (DESIGN.md §8): Plum Pixel and Carved Oak are
   *  both owned, and a save that wears either as its table goes back to the starter (Carved Oak). */
  36: v36ToV37,
  /** v37 -> v38: the skill web (DESIGN.md §10 The skill web): the 11 branches of the old tree become the
   *  web's nodes; each old rank is carried into the node that took its skill over. */
  37: v37ToV38,
  /** v38 -> v39: the roster by tier (DESIGN.md §5 No tier-ups): a card's tier is its own and leaves the
   *  save; stars, level, XP and enhancements are kept. */
  38: v38ToV39,
  /** v39 -> v40: summoning chances (DESIGN.md §2 Summoning): the Card Portal's pity counts toward a
   *  T6 now; a save that made 10 or more pulls has had its first 10-pull; no tier reward is paid yet. */
  39: v39ToV40,
  /** v40 -> v41: three attacks per card (DESIGN.md §2): every owned card's skill starts closed;
   *  it is opened with Cores. */
  40: v40ToV41,
  /** v41 -> v42: the base camp replaces trees, mines, tool lines and the autobuyers (DESIGN.md section 2). */
  41: v41ToV42,
  /** v42 -> v43: the starter weapon (DESIGN.md §2 Starter weapon): a save that began before it is
   *  offered the pick once, and may turn it down. */
  42: v42ToV43,
  /** v43 -> v44: raid bosses (DESIGN.md §2): no tries used, no best scores, no rewards paid. */
  43: v43ToV44,
  /** v44 -> v45: material nodes (DESIGN.md §2 Base camp): every open slot is on the material it
   *  farmed, so none waits to be placed. */
  44: v44ToV45,
  /** v45 -> v46: Ascension reworked (DESIGN.md Ascension): the stat items leave the Starlight shop
   *  and their Starlight comes back, Wider Grounds raises yield instead of slots (the extra slots
   *  are gone, the levels stay), and a run's start floors are recorded. */
  45: v45ToV46,
  /** v46 -> v47: auto-challenge is a default feature (DESIGN.md §6 Challenge): it is on for every
   *  dungeon once, and the Auto-push item leaves the Starlight shop with its price paid back. */
  46: v46ToV47,
  /** v47 -> v48: farming posts (DESIGN.md §2 A team farms a finished dungeon): none yet. */
  47: v47ToV48,
  /** v48 -> v49: the arena and the raid shops (DESIGN.md Arena and raids): no season, no coins,
   *  nothing bought. */
  48: v48ToV49,
  /** v49 -> v50: the tutorial area Thistledown Farm before Mossy Cellar (DESIGN.md section 2): a save
   *  with a beaten Mossy Cellar floor counts the area as done and gets no cards; one without starts in it. */
  49: v49ToV50,
  /** v50 -> v51: Ascension fully resets the maps (DESIGN.md section 2): `clearedBefore` (dungeons
   *  cleared in earlier runs) starts empty and each tier's `record` is its best floor. */
  50: v50ToV51,
  /** v51 -> v52: a loadout per mode (DESIGN.md section 2, Fights): Raids and Arena start as a copy of
   *  the current team, and an empty Training team does too. */
  51: v51ToV52,
  /** v52 -> v53: one loadout for all dungeons (DESIGN.md section 2): the teams each dungeon
   *  remembered are dropped; the current fighting team is the one Dungeons loadout. */
  52: v52ToV53,
  /** v53 -> v54: the account level cap (DESIGN.md Account level rework): a level above
   *  `account.json` `levels.cap` is set to the cap and its banked XP dropped. */
  53: v53ToV54,
  /** v54 -> v55: the Spire (DESIGN.md: Gate Heirlooms come from the Spire). Heirloom shards and
   *  the Gate's pity go: every `SHARDS_PER_SCROLL` shards held become one Heirloom Scroll (part of
   *  one is dropped); the Spire starts at floor 0 with a team copied from the Dungeons one. */
  54: v54ToV55,
  /** v55 -> v56: worker Heirlooms by mastery (DESIGN.md Base camp). The six leave the Gate and
   *  each gem's top tier pays one; the save keeps a list of the gems that paid, empty here: a gem
   *  already past its (new) top tier pays on the next tick, a star if the Heirloom is owned. */
  55: v55ToV56,
};

function v55ToV56(state: Record<string, unknown>): Record<string, unknown> {
  const mastery = isRecord(state['mastery']) ? state['mastery'] : {};
  return { ...state, mastery: { ...mastery, heirloomsPaid: [] } };
}

/** What a held shard was worth in scrolls at format 54 (30 shards unlocked an Heirloom, which now
 *  costs 10 scrolls). A snapshot: a later change to the Gate's price does not change the step. */
const SHARDS_PER_SCROLL = 3;

function v54ToV55(state: Record<string, unknown>): Record<string, unknown> {
  const heirlooms = isRecord(state['heirlooms']) ? state['heirlooms'] : {};
  const shards = isRecord(heirlooms['shards']) ? heirlooms['shards'] : {};
  let held = 0;
  for (const n of Object.values(shards)) if (typeof n === 'number' && n > 0) held += n;
  const scrolls = Math.floor(held / SHARDS_PER_SCROLL);
  const { shards: _s, pity: _p, ...keptHeirlooms } = heirlooms;
  void _s;
  void _p;
  const resources = isRecord(state['resources']) ? { ...state['resources'] } : {};
  if (scrolls > 0) {
    const had = resources['heirloom_scroll'];
    resources['heirloom_scroll'] = String(
      (typeof had === 'string' ? Number(had) || 0 : typeof had === 'number' ? had : 0) + scrolls,
    );
  }
  const cards = isRecord(state['cards']) ? state['cards'] : {};
  const loadouts = isRecord(cards['loadouts']) ? cards['loadouts'] : {};
  const fighting = isRecord(loadouts['fighting']) ? loadouts['fighting'] : {};
  const slots = Array.isArray(fighting['slots']) ? fighting['slots'] : [null, null, null, null];
  const modes = isRecord(cards['modes']) ? cards['modes'] : {};
  return {
    ...state,
    resources,
    heirlooms: { ...keptHeirlooms, doors: null },
    spire: { best: 0 },
    cards: { ...cards, modes: { ...modes, spire: { slots: [...slots] } } },
  };
}

function v53ToV54(state: Record<string, unknown>): Record<string, unknown> {
  const account = isRecord(state['account']) ? state['account'] : null;
  if (!account || typeof account['level'] !== 'number') return state;
  const cap = accountJson.levels.cap;
  if (account['level'] < cap) return state;
  return { ...state, account: { ...account, level: cap, xp: '0' } };
}

function v52ToV53(state: Record<string, unknown>): Record<string, unknown> {
  const { presets: _gone, ...rest } = state;
  void _gone;
  return rest;
}

function v51ToV52(state: Record<string, unknown>): Record<string, unknown> {
  const cards = isRecord(state['cards']) ? state['cards'] : {};
  const loadouts = isRecord(cards['loadouts']) ? cards['loadouts'] : {};
  const fighting = isRecord(loadouts['fighting']) ? loadouts['fighting'] : {};
  const slots = Array.isArray(fighting['slots']) ? fighting['slots'] : [null, null, null, null];
  const copy = (): { slots: unknown[] } => ({ slots: [...slots] });
  const dummy = isRecord(state['dummy']) ? state['dummy'] : null;
  const team = dummy && Array.isArray(dummy['team']) ? dummy['team'] : [];
  const empty = team.every((id: unknown) => id === null || id === undefined);
  return {
    ...state,
    cards: { ...cards, modes: { raids: copy(), arena: copy() } },
    ...(dummy ? { dummy: { ...dummy, team: empty ? [...slots] : team } } : {}),
  };
}

function v50ToV51(state: Record<string, unknown>): Record<string, unknown> {
  const combat = isRecord(state['combat']) ? state['combat'] : {};
  const floors = isRecord(combat['floors']) ? combat['floors'] : {};
  const next: Record<string, unknown> = {};
  for (const [id, progress] of Object.entries(floors)) {
    if (!isRecord(progress) || !isRecord(progress['tiers'])) {
      next[id] = progress;
      continue;
    }
    const tiers: Record<string, unknown> = {};
    for (const [d, tier] of Object.entries(progress['tiers'])) {
      tiers[d] = isRecord(tier) ? { ...tier, record: Number(tier['best']) || 0 } : tier;
    }
    next[id] = { ...progress, tiers };
  }
  return { ...state, clearedBefore: [], combat: { ...combat, floors: next } };
}

/** v47 -> v48 (DESIGN.md §2 A team farms a finished dungeon): every save starts with no posts. */
function v47ToV48(state: Record<string, unknown>): Record<string, unknown> {
  return { ...state, farming: { posts: {} } };
}

/**
 * The camp's slots by level when save format 40 was made (a snapshot of `camp.json`): the rows of
 * [camp level, forest slots, cave slots].
 */
const V41_CAMP_SLOTS: readonly (readonly [number, number, number])[] = [
  [1, 1, 1],
  [3, 2, 1],
  [5, 2, 2],
  [8, 3, 2],
  [11, 3, 3],
  [15, 4, 4],
  [20, 5, 5],
  [28, 6, 6],
];
/** The most the conversion lifts the camp: more than the camp's last slot row asks. */
const V41_MAX_CONVERTED_LEVEL = 40;
/** The milestone ids of the Training lines, which stay (every other saved pick was on a tree, mine or tool line). */
const V41_TRAINING_PICKS: ReadonlySet<string> = new Set([
  'sharpen_5',
  'sharpen_15',
  'sharpen_30',
  'toughen_5',
  'toughen_15',
  'toughen_30',
  'plunder_5',
  'plunder_15',
  'plunder_30',
  'tempo_5',
  'tempo_15',
  'tempo_30',
]);
/** The worth of one milestone pick on a tree, mine or tool line, in levels. */
const V41_PICK_WORTH = 5;
/** Starlight items that went: each is refunded at its price. */
const V41_REFUNDED_ITEMS: Record<string, number> = { timber_steward: 15, vein_steward: 15 };

/** The old places in content order: woods, then ores, with their saved ids. */
const V41_FOREST = ['oak', 'ironbark', 'moonwillow'] as const;
const V41_CAVE = ['copper_quarry', 'iron_deeps', 'crystal_grotto'] as const;

const sumLevels = (levels: unknown): number =>
  isRecord(levels)
    ? Object.values(levels).reduce<number>(
        (n, v) => n + (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0),
        0,
      )
    : 0;

/**
 * v41 -> v42 (DESIGN.md section 2 Base camp): the base camp replaces trees, mines, tool lines,
 * milestone picks on them, the production presets and the autobuyers. The conversion:
 *
 * - Camp level = 1 + floor(worth / 10), at most 40, where worth = the tree levels and mine levels
 *   bought, plus half the tool line levels, plus 5 for each milestone pick on a tree, mine or tool
 *   line (every saved pick that is not one of the Training lines' twelve). Slots are opened by the level, so the open slots follow.
 * - Stocks of the six materials, Money and everything else are kept as they are.
 * - Workers posted on a tree or a mine go to the camp's slots in the old place order (woods into
 *   the forest, ores into the cave), each on a slot farming the material of the place it worked;
 *   workers beyond the open slots go back to the collection.
 * - The Starlight items for the autobuyers are removed and refunded at their price; the second-slot
 *   item keeps its levels and now opens a farming slot in the forest and in the cave per level.
 * - Gauges, depth, tool lines, the production presets and the autobuyer switches are dropped; the
 *   forge is kept as it is. The dummy starts at its default.
 */
function v41ToV42(state: Record<string, unknown>): Record<string, unknown> {
  const production = isRecord(state['production']) ? state['production'] : {};
  const upgrades = isRecord(state['upgrades']) ? state['upgrades'] : {};
  const picks = isRecord(upgrades['picks']) ? upgrades['picks'] : {};
  const trainingPicks = Object.keys(picks).filter((id) => V41_TRAINING_PICKS.has(id));
  const removedPicks = Object.keys(picks).length - trainingPicks.length;
  const worth =
    sumLevels(production['treeLevels']) +
    sumLevels(production['mineLevels']) +
    sumLevels(production['tools']) / 2 +
    V41_PICK_WORTH * removedPicks;
  const level = Math.min(V41_MAX_CONVERTED_LEVEL, 1 + Math.floor(worth / 10));

  const open = (place: 1 | 2): number => {
    let slots = 0;
    for (const row of V41_CAMP_SLOTS) if (row[0] <= level) slots = row[place];
    return slots;
  };
  const prestige = isRecord(state['prestige']) ? { ...state['prestige'] } : null;
  const shop = prestige && isRecord(prestige['shop']) ? { ...prestige['shop'] } : {};
  // The second-slot item adds a slot per level to each place.
  const extra = typeof shop['second_hands'] === 'number' ? Math.max(0, shop['second_hands']) : 0;
  const workers = isRecord(production['workers']) ? production['workers'] : {};
  const place = (
    ids: readonly string[],
    room: number,
  ): { material: string | null; card: string | null }[] => {
    const slots: { material: string | null; card: string | null }[] = [];
    for (const id of ids) {
      const posted = Array.isArray(workers[id]) ? (workers[id] as unknown[]) : [];
      for (const card of posted) {
        if (typeof card === 'string' && slots.length < room) slots.push({ material: id, card });
      }
    }
    return slots;
  };
  const camp = {
    level,
    forest: place(V41_FOREST, open(1) + extra),
    cave: place(V41_CAVE, open(2) + extra),
  };

  let refund = 0;
  for (const [id, price] of Object.entries(V41_REFUNDED_ITEMS)) {
    const bought = typeof shop[id] === 'number' ? shop[id] : 0;
    if (bought > 0) refund += price * Math.min(bought, 1);
    delete shop[id];
  }
  if (prestige) prestige['shop'] = shop;

  const resources = isRecord(state['resources']) ? { ...state['resources'] } : {};
  if (refund > 0) {
    const held = resources['starlight'];
    const have =
      typeof held === 'string' && isDecimalString(held) ? new Decimal(held) : new Decimal(0);
    resources['starlight'] = have.add(refund).toString();
  }
  const presets = isRecord(state['presets']) ? { ...state['presets'] } : null;
  if (presets) delete presets['production'];
  const rest = { ...state };
  delete rest['automation'];
  return {
    ...rest,
    resources,
    ...(prestige ? { prestige } : {}),
    ...(presets ? { presets } : {}),
    production: { forge: production['forge'] },
    camp,
    dummy: { damage: '100', team: [null, null, null, null] },
  };
}

/**
 * The Wood to Prismatic cards by tier when save format 39 was made (a snapshot of cards.json; every
 * other card of that roster is a T6 card or an Heirloom card).
 */
const V39_BASE_CARDS: Record<string, readonly string[]> = {
  wood: [
    'ember_squire',
    'apprentice_feller',
    'cave_digger',
    'rusty_brute',
    'militia_picket',
    'stable_squire',
    'alley_cutpurse',
    'quarry_smasher',
    'fieldhand_archer',
    'hedge_acolyte',
    'field_reaper',
  ],
  bronze: [
    'hollow_spearman',
    'moss_forager',
    'pebble_prospector',
    'brass_vanguard',
    'bronze_warden',
    'bronze_jouster',
    'bronze_sneak',
    'bronze_forgehand',
    'bronze_hunter',
    'bronze_mystic',
    'bronze_gleaner',
  ],
  silver: [
    'grove_keeper',
    'gem_cutter',
    'reaper_test',
    'silver_cavalier',
    'silver_executioner',
    'silver_skirmisher',
    'silver_rider',
    'silver_shiv',
    'silver_sledger',
    'silver_ranger',
    'silver_mage',
  ],
  gold: [
    'storm_duelist',
    'elder_treant',
    'prism_delver',
    'gilded_knight',
    'gold_warlord',
    'golden_hoplite',
    'golden_tilter',
    'golden_anvilmaster',
    'golden_sharpshot',
    'golden_sage',
    'golden_harvester',
  ],
  prismatic: [
    'dawnblade_regent',
    'geode_golem',
    'heartwood_warden',
    'prism_paladin',
    'shard_strider',
    'mirror_cavalier',
    'whisper_assassin',
    'facet_crusher',
    'rainbow_sniper',
    'kaleido_weaver',
    'halfmoon_reaper',
  ],
};

/** Shards a copy past ★6 pays, by tier, when save format 39 was made (cardRules.json). */
const V39_SHARDS: Record<string, number> = {
  wood: 1,
  bronze: 1,
  silver: 2,
  gold: 4,
  prismatic: 8,
  mythic: 25,
};

/**
 * The five "Upgrade a weapon to ..." quests that left with tier-ups, each with the "first ... weapon"
 * quest that took its Summon Scrolls over (quests.json before and after save format 39).
 */
const V39_QUESTS: readonly { gone: string; into: string; scrolls: number }[] = [
  { gone: 'card_tier_bronze', into: 'first_uncommon', scrolls: 1 },
  { gone: 'card_tier_silver', into: 'first_rare', scrolls: 1 },
  { gone: 'card_tier_gold', into: 'first_epic', scrolls: 1 },
  { gone: 'card_tier_prismatic', into: 'first_legendary', scrolls: 2 },
  { gone: 'card_tier_mythic', into: 'first_mythic', scrolls: 3 },
];

/** The camp's slots by level when save format 44 was made (a snapshot of `camp.json`): [level, forest, cave]. */
const V44_CAMP_SLOTS: readonly (readonly [number, number, number])[] = [
  [1, 1, 1],
  [3, 2, 1],
  [5, 2, 2],
  [8, 3, 2],
  [11, 3, 3],
  [15, 4, 4],
  [20, 5, 5],
  [28, 6, 6],
];
/** The Starlight item that adds a slot to each place (`prestige.json` `second_hands`, 1 a level). */
const V44_SLOT_ITEM = 'second_hands';

/** The Starlight shop items v46 removed: [id, base price, growth], to pay their levels back. */
const V46_REMOVED_ITEMS: readonly (readonly [string, number, number])[] = [
  ['starlit_groves', 2, 1.5],
  ['starlit_veins', 2, 1.5],
  ['starforged_edge', 3, 1.6],
  ['celestial_ward', 3, 1.7],
  ['constellation_crystals', 5, 1.8],
  ['wide_skies', 8, 2],
];

/** Hand-outs a finished tutorial area has given (one per milestone; `thistledown_farm` in dungeons.json). */
const TUTORIAL_HANDOUTS = 3;

/** v49 -> v50 (DESIGN.md section 2, A tutorial area before Mossy Cellar). */
function v49ToV50(state: Record<string, unknown>): Record<string, unknown> {
  const combat = isRecord(state['combat']) ? state['combat'] : {};
  const floors = isRecord(combat['floors']) ? combat['floors'] : {};
  const mossy = isRecord(floors['mossy_cellar']) ? floors['mossy_cellar'] : {};
  const tiers = isRecord(mossy['tiers']) ? mossy['tiers'] : {};
  const beaten = Object.values(tiers).some((t) => isRecord(t) && Number(t['best']) > 0);
  const cleared = Array.isArray(state['clearedDungeons'])
    ? (state['clearedDungeons'] as unknown[])
    : [];
  if (beaten || cleared.includes('mossy_cellar')) {
    return { ...state, tutorial: { given: TUTORIAL_HANDOUTS } };
  }
  // Nothing beaten yet: the save starts in the area (Mossy Cellar is locked behind it).
  return { ...state, tutorial: { given: 0 }, activeDungeonId: 'thistledown_farm' };
}

/** v48 -> v49 (DESIGN.md Arena and raids): an empty arena record; the first season starts when the
 *  game next looks at the clock. */
function v48ToV49(state: Record<string, unknown>): Record<string, unknown> {
  return {
    ...state,
    arena: {
      season: 0,
      checkedAt: 0,
      paidThrough: 0,
      points: 0,
      wins: 0,
      losses: 0,
      day: null,
      used: 0,
      rolls: 0,
      coins: 0,
      raidCoins: {},
      raidBest: {},
      bought: [],
      chests: [],
      frames: [],
    },
  };
}

/**
 * v45 -> v46: the Starlight spent on the removed stat items is paid back (the sum of their level
 * prices) and the items go; Wider Grounds keeps its levels (now +20% yield each) and the camp
 * keeps only the slots its level opens; the run's start
 * floors are empty (the whole run so far counts as the climb).
 */
function v45ToV46(state: Record<string, unknown>): Record<string, unknown> {
  const prestige = isRecord(state['prestige']) ? { ...state['prestige'] } : {};
  const shop: Record<string, unknown> = isRecord(prestige['shop']) ? { ...prestige['shop'] } : {};
  let refund = 0;
  for (const [id, base, growth] of V46_REMOVED_ITEMS) {
    const level = typeof shop[id] === 'number' ? Math.max(0, Math.floor(shop[id])) : 0;
    for (let i = 0; i < level; i += 1) refund += Math.ceil(base * growth ** i);
    delete shop[id];
  }
  prestige['shop'] = shop;
  prestige['runFloors'] = {};
  const resources: Record<string, unknown> = isRecord(state['resources'])
    ? { ...state['resources'] }
    : {};
  if (refund > 0) {
    const held = typeof resources['starlight'] === 'string' ? Number(resources['starlight']) : 0;
    resources['starlight'] = String((Number.isFinite(held) ? held : 0) + refund);
  }
  const camp = isRecord(state['camp']) ? { ...state['camp'] } : null;
  if (camp) {
    const level = typeof camp['level'] === 'number' ? Math.max(1, Math.floor(camp['level'])) : 1;
    for (const [place, column] of [
      ['forest', 1],
      ['cave', 2],
    ] as const) {
      let open = 0;
      for (const row of V44_CAMP_SLOTS) if (row[0] <= level) open = row[column];
      if (Array.isArray(camp[place])) camp[place] = (camp[place] as unknown[]).slice(0, open);
    }
  }
  return { ...state, prestige, resources, ...(camp ? { camp } : {}) };
}

/** What Auto-push cost at format 46 (one level, 6 Starlight), paid back to an owner. */
const V47_AUTO_PUSH_PRICE = 6;

/**
 * v46 -> v47 (DESIGN.md §6 Challenge): auto-challenge is a default feature. It is switched on for
 * every dungeon once (the player may turn it off after), and Auto-push leaves the Starlight shop:
 * an owner gets its price back.
 */
function v46ToV47(state: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...state };
  const combat = isRecord(state['combat']) ? { ...state['combat'] } : null;
  if (combat && isRecord(combat['floors'])) {
    const floors: Record<string, unknown> = {};
    for (const [id, p] of Object.entries(combat['floors'])) {
      floors[id] = isRecord(p) ? { ...p, autoChallenge: true } : p;
    }
    combat['floors'] = floors;
    out['combat'] = combat;
  }
  const prestige = isRecord(state['prestige']) ? { ...state['prestige'] } : null;
  if (prestige && isRecord(prestige['shop']) && 'auto_push' in prestige['shop']) {
    const shop: Record<string, unknown> = { ...prestige['shop'] };
    const owned = typeof shop['auto_push'] === 'number' && shop['auto_push'] > 0;
    delete shop['auto_push'];
    prestige['shop'] = shop;
    out['prestige'] = prestige;
    if (owned) {
      const resources: Record<string, unknown> = isRecord(state['resources'])
        ? { ...state['resources'] }
        : {};
      const held = typeof resources['starlight'] === 'string' ? Number(resources['starlight']) : 0;
      resources['starlight'] = String((Number.isFinite(held) ? held : 0) + V47_AUTO_PUSH_PRICE);
      out['resources'] = resources;
    }
  }
  return out;
}

/**
 * v44 -> v45 (DESIGN.md §2 Base camp): a slot belongs to a material node, placed when it opens. A
 * slot that was open at format 44 keeps the material it farmed: its chosen one, else the place's
 * first (Oak, Copper Quarry), so no existing slot waits to be placed.
 */
function v44ToV45(state: Record<string, unknown>): Record<string, unknown> {
  const camp = isRecord(state['camp']) ? state['camp'] : null;
  if (!camp) return state;
  const level = typeof camp['level'] === 'number' ? Math.max(1, Math.floor(camp['level'])) : 1;
  const prestige = isRecord(state['prestige']) ? state['prestige'] : {};
  const shop = isRecord(prestige['shop']) ? prestige['shop'] : {};
  const bought = typeof shop[V44_SLOT_ITEM] === 'number' ? Math.max(0, shop[V44_SLOT_ITEM]) : 0;
  const first = { forest: 'oak', cave: 'copper_quarry' } as const;
  const rebuilt: Record<string, unknown> = { ...camp };
  for (const [place, column] of [
    ['forest', 1],
    ['cave', 2],
  ] as const) {
    let open = 0;
    for (const row of V44_CAMP_SLOTS) if (row[0] <= level) open = row[column];
    open += bought;
    const saved = Array.isArray(camp[place]) ? (camp[place] as unknown[]) : [];
    const slots: unknown[] = [];
    for (let index = 0; index < Math.max(open, saved.length); index += 1) {
      const entry = saved[index];
      const slot: Record<string, unknown> = isRecord(entry)
        ? entry
        : { material: null, card: null };
      const material = typeof slot['material'] === 'string' ? slot['material'] : first[place];
      slots.push({ ...slot, material });
    }
    rebuilt[place] = slots;
  }
  return { ...state, camp: rebuilt };
}

/** v43 -> v44 (DESIGN.md §2 Raid bosses): an empty raid record. */
function v43ToV44(state: Record<string, unknown>): Record<string, unknown> {
  return { ...state, raids: { day: null, used: {}, best: {}, paid: {}, level: {} } };
}

/** v40 -> v41 (DESIGN.md §2 Three attacks per card): every owned card gets `skillOpen: false`. */
function v40ToV41(state: Record<string, unknown>): Record<string, unknown> {
  const cards = isRecord(state['cards']) ? state['cards'] : null;
  if (!cards || !isRecord(cards['owned'])) return state;
  const owned: Record<string, unknown> = {};
  for (const [id, c] of Object.entries(cards['owned']))
    owned[id] = isRecord(c) ? { ...c, skillOpen: false } : c;
  return { ...state, cards: { ...cards, owned } };
}

/**
 * v42 -> v43: the starter weapon (DESIGN.md §2 Starter weapon). An existing save would never get
 * the pick otherwise, so it is offered once when the save loads; the screen may be closed without
 * a pick. No card changes.
 */
function v42ToV43(state: Record<string, unknown>): Record<string, unknown> {
  return { ...state, starter: { done: false, skippable: true } };
}

/**
 * v39 -> v40: summoning chances (DESIGN.md §2 Summoning). The Card Portal level is read from the
 * pulls the save already counts, so it needs no new field. The Card Portal's pity counter counted
 * pulls since a Prismatic or better; it now counts pulls since a T6, so it starts again from 0.
 * `summon.firstTenPullDone` is true when the save made at least 10 pulls from the Card Portal (a
 * save with fewer has not had its first 10-pull yet and gets the Gold). `tierRewardsClaimed`
 * starts empty: the tiers the save already completed are paid when it loads (`settleTierRewards`).
 */
function v39ToV40(state: Record<string, unknown>): Record<string, unknown> {
  const portals = isRecord(state['portals']) ? { ...state['portals'] } : {};
  const card = isRecord(portals['card_portal']) ? portals['card_portal'] : null;
  const pulls = card && typeof card['pulls'] === 'number' ? card['pulls'] : 0;
  if (card) portals['card_portal'] = { ...card, pity: 0 };
  const summon = isRecord(state['summon']) ? state['summon'] : {};
  return {
    ...state,
    portals,
    summon: { ...summon, firstTenPullDone: pulls >= 10, tierRewardsClaimed: [] },
  };
}

/**
 * v38 -> v39: the roster by tier (DESIGN.md §5 No tier-ups, Saves keep their cards). A card's tier is
 * its own and is no longer saved: the saved `tier` of every owned card is dropped, and the card
 * stands at its own tier whatever tier it had been raised to. Stars, level, XP and enhancements are
 * kept as they are (the new level cap is never below the old one). A star now costs one copy at
 * every tier, so a star bar holding more than the stars left to ★6 pays the rest as shards. Money
 * and materials spent on tier-ups are not paid back. The five "Upgrade a weapon to ..." quests are
 * gone: one whose scrolls were not claimed, while the quest that took them over was, pays them now.
 */
function v38ToV39(state: Record<string, unknown>): Record<string, unknown> {
  const cards = isRecord(state['cards']) ? { ...state['cards'] } : {};
  const owned = isRecord(cards['owned']) ? { ...cards['owned'] } : {};
  const tierOf = new Map<string, string>();
  for (const [tier, ids] of Object.entries(V39_BASE_CARDS))
    for (const id of ids) tierOf.set(id, tier);
  let shards = typeof cards['shards'] === 'number' ? cards['shards'] : 0;
  for (const [id, value] of Object.entries(owned)) {
    if (!isRecord(value)) continue;
    const { tier: saved, ...card } = value;
    // An Heirloom card has no star bar: its fill is left alone.
    if (saved !== 'heirloom') {
      const stars = typeof card['stars'] === 'number' ? card['stars'] : 1;
      const fill = typeof card['starFill'] === 'number' ? card['starFill'] : 0;
      const room = Math.max(0, 6 - stars);
      if (fill > room) {
        shards += Math.floor((fill - room) * V39_SHARDS[tierOf.get(id) ?? 'mythic']!);
        card['starFill'] = room;
      }
    }
    owned[id] = card;
  }
  cards['owned'] = owned;
  cards['shards'] = shards;

  const quests = isRecord(state['quests']) ? { ...state['quests'] } : {};
  const resources = isRecord(state['resources']) ? { ...state['resources'] } : {};
  let scrolls = 0;
  for (const q of V39_QUESTS) {
    const gone = quests[q.gone];
    const into = quests[q.into];
    const goneClaimed = isRecord(gone) && gone['claimed'] === true;
    const intoClaimed = isRecord(into) && into['claimed'] === true;
    if (intoClaimed && !goneClaimed) scrolls += q.scrolls;
    delete quests[q.gone];
  }
  if (scrolls > 0) {
    const held = new Decimal(
      typeof resources['summon_scroll'] === 'string' ? resources['summon_scroll'] : 0,
    );
    resources['summon_scroll'] = held.add(scrolls).toString();
  }
  return { ...state, cards, quests, resources };
}

/** What an old branch skill costs a rank and has as its ranks, by its slot letter (s small, l large, k keystone). */
const OLD_SKILL = {
  s: { cost: 1, max: 5 },
  l: { cost: 2, max: 3 },
  k: { cost: 5, max: 1 },
} as const;

interface RawWebNode {
  id: string;
  parent: string | null;
  maxLevel: number;
  absorbs: { id: string; weight: number }[];
}

/**
 * v37 -> v38 (DESIGN.md §10 The skill web): `account.skills` of the 11 branches becomes `account.web`.
 * A web node gets the share of its levels that matches the share of its old skills that was bought
 * (points spent over points the old skills could take, weighted), rounded down, so a save never
 * pays more than it did and the rest comes back as free points; a keystone is kept when all of its
 * old skills were bought; a node whose parent has no level gives the parent one. The old
 * branch ranks are removed; points are derived, so nothing needs a refund step, and a rounding that
 * leaves more spent than earned is fitted on load. The weapon circles' ranks stay.
 */
function v37ToV38(state: Record<string, unknown>): Record<string, unknown> {
  const account = isRecord(state['account']) ? { ...state['account'] } : {};
  const skills = isRecord(account['skills']) ? { ...account['skills'] } : {};
  const nodes = (webJson as { nodes: RawWebNode[] }).nodes;
  const bought = (id: string): number => {
    const rank = skills[id];
    return typeof rank === 'number' && rank > 0 ? rank : 0;
  };
  const kind = (id: string): keyof typeof OLD_SKILL | null => {
    const letter = id.split('_').at(-1)?.[0];
    return letter === 's' || letter === 'l' || letter === 'k' ? letter : null;
  };
  const web: Record<string, number> = {};
  const absorbed = new Set<string>();
  for (const node of nodes) {
    let spent = 0;
    let room = 0;
    for (const a of node.absorbs) {
      const k = kind(a.id);
      if (!k) continue;
      absorbed.add(a.id);
      const rule = OLD_SKILL[k];
      spent += Math.min(bought(a.id), rule.max) * rule.cost * a.weight;
      room += rule.max * rule.cost * a.weight;
    }
    // rounded down: a save never pays more than it did, the rest comes back as free points
    web[node.id] =
      room > 0 ? Math.min(node.maxLevel, Math.floor((node.maxLevel * spent) / room + 1e-9)) : 0;
  }
  // a node needs its parent
  for (const node of [...nodes].reverse()) {
    if ((web[node.id] ?? 0) > 0 && node.parent && !((web[node.parent] ?? 0) > 0))
      web[node.parent] = 1;
  }
  for (const id of Object.keys(web)) if (!web[id]) delete web[id];
  for (const id of absorbed) delete skills[id];
  account['skills'] = skills;
  account['web'] = web;
  return { ...state, account };
}

/** The Heirloom cards that left at save format 32, each with the kept Heirloom of its type (a snapshot). */
const V32_HEIRLOOM_MERGE: Readonly<Record<string, string>> = {
  nightfall: 'solaris',
  kingsoath: 'grimhowl',
  lumen_fang: 'nightsting',
  abyss_thorn: 'skypiercer',
  doomrider: 'sunrider',
  worldforge: 'grave_anvil',
  umbral_string: 'starweaver',
  lifebloom: 'soulwell',
  graceharvest: 'last_breath',
  deepmaw: 'heartdelver',
  rotfeller: 'elderwarden',
};
/** The Heirloom Gate's unlock and star shard costs at save format 32 (a snapshot of heirlooms.json). */
const V32_UNLOCK_SHARDS = 30;
const V32_STAR_SHARDS = [10, 15, 20, 25, 30];

/** Renames every string value equal to a removed Heirloom id, and every object key of one that has no kept twin. */
function v32Rename(value: unknown): unknown {
  if (typeof value === 'string') return V32_HEIRLOOM_MERGE[value] ?? value;
  if (Array.isArray(value)) return value.map(v32Rename);
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    const to = V32_HEIRLOOM_MERGE[key];
    if (to === undefined) out[key] = v32Rename(v);
    else if (!(to in value) && !(to in out)) out[to] = v32Rename(v);
  }
  return out;
}

/**
 * v31 -> v32 (DESIGN.md §5 Heirlooms, Saves keep their Heirlooms): a removed Heirloom owned goes to
 * the kept Heirloom of its type. A kept one not owned takes its place as it is (its enhancements
 * and tree are dropped: they were the removed card's options); one already owned keeps the higher
 * stars and level, and the lower one's unlock and stars become shards of the kept one (as do the
 * removed one's own shards). Loadouts, presets and every other card id are renamed to the kept one.
 */
function v31ToV32(state: Record<string, unknown>): Record<string, unknown> {
  const cards = isRecord(state['cards']) ? { ...state['cards'] } : {};
  const owned = isRecord(cards['owned']) ? { ...cards['owned'] } : {};
  const heirlooms = isRecord(state['heirlooms']) ? { ...state['heirlooms'] } : {};
  const shards = isRecord(heirlooms['shards']) ? { ...heirlooms['shards'] } : {};
  const trees = isRecord(heirlooms['trees']) ? { ...heirlooms['trees'] } : {};
  const worth = (stars: number): number =>
    V32_UNLOCK_SHARDS + V32_STAR_SHARDS.slice(0, Math.max(0, stars - 1)).reduce((a, b) => a + b, 0);
  const num = (v: unknown, fallback: number): number => (typeof v === 'number' ? v : fallback);
  for (const [from, to] of Object.entries(V32_HEIRLOOM_MERGE)) {
    const gone = owned[from];
    delete owned[from];
    delete trees[from];
    let extra = typeof shards[from] === 'number' ? shards[from] : 0;
    delete shards[from];
    if (isRecord(gone)) {
      const kept = owned[to];
      if (!isRecord(kept)) {
        owned[to] = { ...gone, enhancements: [] };
      } else {
        const goneStars = num(gone['stars'], 1);
        const keptStars = num(kept['stars'], 1);
        const goneLevel = num(gone['level'], 1);
        const keptLevel = num(kept['level'], 1);
        extra += worth(Math.min(goneStars, keptStars));
        const level = Math.max(goneLevel, keptLevel);
        owned[to] = {
          ...kept,
          stars: Math.max(goneStars, keptStars),
          level,
          xp: goneLevel > keptLevel ? gone['xp'] : kept['xp'],
        };
      }
    }
    if (extra > 0) shards[to] = num(shards[to], 0) + extra;
  }
  cards['owned'] = owned;
  heirlooms['shards'] = shards;
  heirlooms['trees'] = trees;
  return v32Rename({ ...state, cards, heirlooms }) as Record<string, unknown>;
}

/** v30 -> v31 (DESIGN.md �8 Plum Pixel and Tavern Wood tables): see the table above. */
function v30ToV31(state: Record<string, unknown>): Record<string, unknown> {
  const cosmetics = isRecord(state['cosmetics']) ? { ...state['cosmetics'] } : {};
  const owned = isRecord(cosmetics['owned']) ? { ...cosmetics['owned'] } : {};
  if (!isRecord(owned['gn_table'])) owned['gn_table'] = { level: 1, copies: 1 };
  cosmetics['owned'] = owned;
  const loadout: Record<string, unknown> = isRecord(cosmetics['loadout'])
    ? { ...cosmetics['loadout'] }
    : { cards: {} };
  const slots = isRecord(loadout['slots']) ? { ...loadout['slots'] } : {};
  const worn = slots['table'];
  if (isRecord(worn) && worn['id'] === 'gn_table') delete slots['table'];
  loadout['slots'] = slots;
  cosmetics['loadout'] = loadout;
  return { ...state, cosmetics };
}

/** The Mythic/Void level cap when save format 30 was made (a snapshot). */
const V30_MYTHIC_CAP = 120;

/**
 * v29 -> v30: Heirlooms leave the upgrade ladder (DESIGN.md §5 Saves keep their Heirlooms). Every
 * card at the Heirloom tier goes back to the Mythic/Void tier at ★6 with its level up to 120 and
 * its enhancements; what it had as an Heirloom (stars, level) is listed in `heirloomMigration`,
 * which `deserializeState` turns into the Heirloom cards (it needs the content to know which
 * Heirloom a card's type and side give). The Heirloom Gate starts with no pulls and no shards.
 */
function v29ToV30(state: Record<string, unknown>): Record<string, unknown> {
  const cards = isRecord(state['cards']) ? { ...state['cards'] } : {};
  const owned = isRecord(cards['owned']) ? { ...cards['owned'] } : {};
  const moved: { card: string; stars: number; level: number }[] = [];
  for (const [id, raw] of Object.entries(owned)) {
    if (!isRecord(raw) || raw['tier'] !== 'heirloom') continue;
    const level = typeof raw['level'] === 'number' ? raw['level'] : 1;
    const stars = typeof raw['stars'] === 'number' ? raw['stars'] : 1;
    moved.push({ card: id, stars, level });
    const capped = Math.min(level, V30_MYTHIC_CAP);
    owned[id] = {
      ...raw,
      tier: 'mythic',
      stars: 6,
      level: capped,
      starFill: 0,
      xp: capped < level ? '0' : raw['xp'],
    };
  }
  cards['owned'] = owned;
  return {
    ...state,
    cards,
    heirlooms: { shards: {}, pity: 0, pulls: 0, trees: {} },
    heirloomMigration: moved,
  };
}

/** Crystals one pull cost when save format 27 was made (a snapshot): a scroll is worth this. */
export const V27_CRYSTALS_PER_SCROLL = 300;

/** The crystal each scroll is converted from (DESIGN.md §3 Scroll details). */
const V27_SCROLLS = { summon_scroll: 'summon_crystal', glamour_scroll: 'glamour_crystal' } as const;

/**
 * v26 -> v27: the table update (user, 2026-11-11). Adds
 * the state of the rules it builds, all inert until their packages read it:
 * - every dungeon gets an auto-challenge switch, on where it was pushing (`mode` stays for now);
 * - the fight gets the enemy being fought (the first), no knockout wait carried over, no Challenge running, no auto-challenge
 *   wait and no damage on any team card; the HP of the floor being fought is dropped (`bossHp`
 *   becomes one enemy's HP), so the floor starts fresh;
 * - the crystals held become scrolls at the pull price (300 crystals a scroll, rounded down) and
 *   the crystals are dropped: the portals, wages and rewards all pay scrolls now;
 * - the empty support slots of the fighting loadout fill with the best owned fighting cards, and a
 *   player on a dungeon with nothing beaten moves to the last dungeon with a beaten floor
 *   (DESIGN.md §6 "An old save gets its team and a floor it can farm", `migrationTeam.ts`);
 * - no Focus Portal kind, daily reward, presets, bonds, expeditions or Ascension challenges yet.
 */
function v26ToV27(state: Record<string, unknown>): Record<string, unknown> {
  const combat = isRecord(state['combat']) ? state['combat'] : {};
  const floors = isRecord(combat['floors']) ? combat['floors'] : {};
  const account = isRecord(state['account']) ? state['account'] : {};
  const accountLevel = typeof account['level'] === 'number' ? account['level'] : 1;
  const resources = isRecord(state['resources']) ? { ...state['resources'] } : {};
  for (const [scroll, crystal] of Object.entries(V27_SCROLLS)) {
    const held = resources[crystal];
    const crystals = typeof held === 'string' && isDecimalString(held) ? new Decimal(held) : null;
    resources[scroll] =
      crystals && crystals.gt(0) ? crystals.div(V27_CRYSTALS_PER_SCROLL).floor().toString() : '0';
    delete resources[crystal];
  }
  return {
    ...state,
    resources,
    cards: isRecord(state['cards']) ? fillTeam(state['cards'], accountLevel) : state['cards'],
    activeDungeonId: farmableDungeon(state['activeDungeonId'], floors),
    bossHp: null,
    combat: {
      ...combat,
      floors: Object.fromEntries(
        Object.entries(floors).map(([id, p]) => [
          id,
          isRecord(p) ? { ...p, autoChallenge: p['mode'] !== 'farm' } : p,
        ]),
      ),
      enemyIndex: 0,
      knockoutSeconds: 0,
      challenge: null,
      challengeWaitSeconds: 0,
      cardDamage: {},
      cardsOut: [],
    },
    summon: { focusKind: null, dailyClaimedDay: null },
    presets: {
      dungeons: {},
      production: { logging: [null, null, null], mining: [null, null, null] },
    },
    discoveredBonds: [],
    expeditions: { trips: [], completed: 0 },
    ascensionChallenges: { active: null, completions: {} },
  };
}

/** The first tree kind and mine type when save format 26 was made (a snapshot). */
const V26_FIRST_PRODUCER = { logging: 'oak', mining: 'copper_quarry' } as const;

/** Floors of each dungeon on Normal when save format 26 was made (a snapshot). */
const V26_FLOORS: Record<string, number> = {
  mossy_cellar: 10,
  ember_crypt: 20,
  frostspire_vault: 30,
  thunderpeak_aerie: 40,
  sunken_sanctum: 50,
  void_hollow: 60,
};

/**
 * v25 -> v26: the balance update (user, 2026-11-11). Logging and mining cards become workers
 * (DESIGN.md §4 Workers): each job's main card becomes the worker of that job's first tree or
 * mine, and the job's harvest gauge moves with it. The boss kills of each dungeon become the
 * stage kills of its Normal last floor (§6 Stage stars), keyed `"<dungeon>:normal:<last floor>"`
 * as `stageKey` writes it in format 26. Cards keep their stars, levels and tiers. Everything else
 * starts empty: no tool lines, depth, forge, wishlist, chests paid, overflow switches or
 * autobuyers switched on. The old loadouts, burst gauges and kill counts stay as they are: the
 * game still reads them until the packages that replace them remove them.
 */
function v25ToV26(state: Record<string, unknown>): Record<string, unknown> {
  const production = isRecord(state['production']) ? state['production'] : {};
  const combat = isRecord(state['combat']) ? state['combat'] : {};
  const cards = isRecord(state['cards']) ? state['cards'] : {};
  const loadouts = isRecord(cards['loadouts']) ? cards['loadouts'] : {};
  const bursts = isRecord(state['bursts']) ? state['bursts'] : {};
  const workers: Record<string, string[]> = {};
  const harvestGauges: Record<string, unknown> = {};
  for (const job of ['logging', 'mining'] as const) {
    const loadout = loadouts[job];
    const main = isRecord(loadout) ? loadout['main'] : null;
    if (typeof main !== 'string') continue;
    const producer = V26_FIRST_PRODUCER[job];
    workers[producer] = [main];
    // An empty gauge needs no entry (missing = empty).
    const gauge = bursts[job];
    if (isRecord(gauge) && (gauge['gauge'] !== 0 || gauge['timer'] !== 0))
      harvestGauges[producer] = { ...gauge };
  }
  const kills = isRecord(combat['kills']) ? combat['kills'] : {};
  const stageKills: Record<string, unknown> = {};
  for (const [dungeonId, count] of Object.entries(kills)) {
    const last = V26_FLOORS[dungeonId];
    if (last === undefined || typeof count !== 'number' || !(count > 0)) continue;
    stageKills[`${dungeonId}:normal:${last}`] = count;
  }
  return {
    ...state,
    production: {
      ...production,
      workers,
      harvestGauges,
      tools: {},
      depth: {},
      forge: { recipe: null, progress: '0', worker: null },
    },
    combat: { ...combat, stageKills, stageChests: {}, overflow: {} },
    cards: { ...cards, wishlist: [] },
    automation: { treeLevels: false, mineLevels: false, reservePercent: 0 },
  };
}

/**
 * v24 -> v25. Replay Normal first (user, 2026-11-10): format 24 put a dungeon that had been
 * cleared by boss kills on its Normal last floor with Hard open, although its floors had never
 * been played. Every dungeon now starts again on floor 1 of Normal, pushing, with nothing
 * beaten, so Hard opens only by beating the Normal boss through the floors. What a clear
 * unlocked stays: the cleared dungeons, the next dungeons and the mines, kills and medals.
 * Format 24 was two days old, so floors played in it are replayed too. Training levels (the
 * repeatable fighting upgrades) start at none.
 */
function v24ToV25(state: Record<string, unknown>): Record<string, unknown> {
  const combat = isRecord(state['combat']) ? state['combat'] : {};
  return { ...state, bossHp: null, combat: { ...combat, floors: {}, training: {} } };
}

/** Floors of each dungeon when save format 24 was made (a snapshot: migrations never read the
 *  content, which may change later). */
const V24_FLOORS: Record<string, number> = {
  mossy_cellar: 10,
  ember_crypt: 20,
  frostspire_vault: 30,
};

/**
 * v23 -> v24: dungeons became stacks of floors, with progress saved per dungeon and difficulty
 * (current floor, best floor; the endless depths use the same shape). A dungeon already cleared
 * stays cleared and stands on its Normal last floor, the boss it was farming, with that floor as
 * its best, in farm mode; every other dungeon starts on floor 1 in push mode, which is what a
 * missing entry means. The boss being fought is respawned, because the HP now belongs to a floor.
 * Kill counts and boss medals stay as they are.
 */
function v23ToV24(state: Record<string, unknown>): Record<string, unknown> {
  const combat = isRecord(state['combat']) ? state['combat'] : {};
  const cleared = Array.isArray(state['clearedDungeons']) ? state['clearedDungeons'] : [];
  const floors: Record<string, unknown> = {};
  for (const id of cleared) {
    const count = typeof id === 'string' ? V24_FLOORS[id] : undefined;
    if (typeof id !== 'string' || count === undefined) continue;
    floors[id] = {
      difficulty: 'normal',
      mode: 'farm',
      tiers: { normal: { floor: count, best: count } },
    };
  }
  return { ...state, bossHp: null, combat: { ...combat, floors } };
}

/** The factor crystals were repriced by in save format 23. */
export const V23_CRYSTAL_FACTOR = 30;

/** v22 -> v23: Summon and Glamour Crystals held times 30 (junk amounts count as 0). */
function v22ToV23(state: Record<string, unknown>): Record<string, unknown> {
  const resources = isRecord(state['resources']) ? { ...state['resources'] } : {};
  for (const id of ['summon_crystal', 'glamour_crystal']) {
    const held = resources[id];
    if (typeof held === 'string' && isDecimalString(held)) {
      resources[id] = new Decimal(held).mul(V23_CRYSTAL_FACTOR).toString();
    }
  }
  return { ...state, resources };
}

/** Old weapon kind -> its new item type (maul, twin blades and the Soul Reaper scythe). */
const V22_WEAPONS: Record<string, string> = {
  maul: 'hammer',
  twin_blades: 'dagger',
  soul_reaper: 'scythe',
};
/** Kept legacy skins whose id changed (maul 06 and 07 became hammer skins). */
const V22_SKIN_IDS: Record<string, string> = {
  'legacy-maul-06': 'legacy-hammer-01',
  'legacy-maul-07': 'legacy-hammer-02',
};

/**
 * v21 -> v22: a Unique card is at the Mythic/Void tier (T6, by the card's side, which the game
 * knows from the card); Bronze to Prismatic keep their names (Bronze is T2 now, Wood is the new
 * first tier). A worn Soul Reaper skin (free before) stays worn as an owned scythe legacy skin;
 * weapon skins move to their new type; legacy skins that are not kept are dropped on load. Cards
 * above their rarity's cap are clamped (and paid back) on load, where the cards are known.
 */
function v21ToV22(state: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...state };
  if (isRecord(state['cards']) && isRecord(state['cards']['owned'])) {
    const owned = Object.fromEntries(
      Object.entries(state['cards']['owned']).map(([id, card]) => [
        id,
        isRecord(card) && card['tier'] === 'unique' ? { ...card, tier: 'mythic' } : card,
      ]),
    );
    out['cards'] = { ...state['cards'], owned };
  }
  const legacy = new Set<string>(
    Array.isArray(state['legacySkins'])
      ? state['legacySkins'].filter((x): x is string => typeof x === 'string')
      : [],
  );
  const skins: Record<string, string> = {};
  for (const [weapon, skin] of Object.entries(
    isRecord(state['weaponSkins']) ? state['weaponSkins'] : {},
  )) {
    if (typeof skin !== 'string') continue;
    const to = V22_WEAPONS[weapon] ?? weapon;
    const scythe = /^skin-(\d\d)$/.exec(skin);
    if (weapon === 'soul_reaper' && scythe) {
      const n = Number(scythe[1]);
      if (n >= 1 && n <= 12) {
        const id = `legacy-scythe-${String(n + 1).padStart(2, '0')}`;
        legacy.add(id);
        skins[to] = id;
      }
      continue;
    }
    skins[to] = V22_SKIN_IDS[skin] ?? skin;
  }
  out['weaponSkins'] = skins;
  out['legacySkins'] = [...legacy].map((id) => V22_SKIN_IDS[id] ?? id);
  return out;
}

/** Price of the first plot / slot at save format 15 (production.json `expansion`): base and growth. */
const V15_EXPANSION = { base: 25, growth: 1.4 };

/**
 * Money the first `count` buys of an exponential curve cost: each price is `base * growth^n`,
 * rounded up like a buy (the game never charges a fraction).
 */
function curvePaid(curve: { base: number; growth: number }, count: number): Decimal {
  let paid = new Decimal(0);
  for (let n = 0; n < Math.max(0, Math.floor(count)); n++) {
    const price = new Decimal(curve.base).mul(new Decimal(curve.growth).pow(n));
    const near = price.round();
    // Drop float noise first (25 x 1.4^2 is 49.00000000000001 and must cost 49, not 50).
    paid = paid.add(price.sub(near).abs().lte(near.abs().mul(1e-9)) ? near : price.ceil());
  }
  return paid;
}

/** Adds Money to the resources of a state payload (a copy). Junk money counts as 0. */
function withMoney(state: Record<string, unknown>, refund: Decimal): Record<string, unknown> {
  if (!refund.gt(0)) return state;
  const resources = isRecord(state['resources']) ? { ...state['resources'] } : {};
  const money = resources['money'];
  const held =
    typeof money === 'string' && isDecimalString(money) ? new Decimal(money) : new Decimal(0);
  resources['money'] = held.add(refund).toString();
  return { ...state, resources };
}

/**
 * v15 -> v16: one of each (DESIGN.md §4). Plots, slots and expansions are gone: every unlocked
 * tree kind and mine type produces once, at its level. The production part loses `logging` and
 * `mining` (plots, slots, expansions) and keeps unlocks and levels; the Money spent on the
 * expansions is paid back (each price of the old curve, rounded up).
 */
function v15ToV16(state: Record<string, unknown>): Record<string, unknown> {
  const production = isRecord(state['production']) ? state['production'] : {};
  const { logging, mining, ...kept } = production;
  let refund = new Decimal(0);
  for (const part of [logging, mining]) {
    refund = refund.add(curvePaid(V15_EXPANSION, isRecord(part) ? levelOf(part['expansions']) : 0));
  }
  return withMoney({ ...state, production: kept }, refund);
}

/** The Money curves of the three damage lines at save format 16 (combat.json): base and growth. */
const V16_DAMAGE_LINES = {
  copper_edge: { base: 10, growth: 1.11 },
  iron_edge: { base: 200, growth: 1.12 },
  crystal_edge: { base: 3000, growth: 1.13 },
} as const;
/** The six shelf upgrades that depended on the damage lines, with their Money price at format 16. */
const V16_DAMAGE_UPGRADES = {
  copper_temper: 5_000,
  copper_hardening: 1_000_000,
  iron_temper: 100_000,
  iron_hardening: 30_000_000,
  crystal_temper: 1_500_000,
  crystal_hardening: 1_000_000_000,
} as const;
/** The level cap of each tier from format 17 on (cardRules.json `levelCaps`); stars do not count. */
const V17_LEVEL_CAPS: Record<string, number> = { bronze: 20, silver: 40, gold: 60, prismatic: 80 };

/**
 * v18 -> v19: the Shield Warden card was removed (DESIGN.md §5: shields do not fit the weapon
 * cards). A saved Shield Warden is paid back in shards, 2 per star (its Rare shard value in
 * format 18), and its cosmetics, shard shop purchases and loadout slots are dropped.
 */
function v18ToV19(state: Record<string, unknown>): Record<string, unknown> {
  const REMOVED = 'shield_warden';
  const out: Record<string, unknown> = { ...state };
  if (isRecord(state['cards'])) {
    const cards = { ...state['cards'] };
    const owned = isRecord(cards['owned']) ? { ...cards['owned'] } : {};
    const card = owned[REMOVED];
    if (isRecord(card)) {
      const stars = Math.max(1, Math.floor(Number(card['stars']) || 1));
      cards['shards'] = Math.floor(Number(cards['shards']) || 0) + 2 * stars;
    }
    delete owned[REMOVED];
    cards['owned'] = owned;
    if (isRecord(cards['loadouts'])) {
      const loadouts: Record<string, unknown> = {};
      for (const [job, l] of Object.entries(cards['loadouts'])) {
        if (!isRecord(l)) {
          loadouts[job] = l;
          continue;
        }
        loadouts[job] = {
          ...l,
          main: l['main'] === REMOVED ? null : l['main'],
          supports: Array.isArray(l['supports'])
            ? l['supports'].map((id: unknown) => (id === REMOVED ? null : id))
            : l['supports'],
        };
      }
      cards['loadouts'] = loadouts;
    }
    out['cards'] = cards;
  }
  if (isRecord(state['cosmetics']) && isRecord(state['cosmetics']['loadout'])) {
    const loadout = state['cosmetics']['loadout'];
    if (isRecord(loadout['cards'])) {
      const perCard = { ...loadout['cards'] };
      delete perCard[REMOVED];
      out['cosmetics'] = { ...state['cosmetics'], loadout: { ...loadout, cards: perCard } };
    }
  }
  if (isRecord(state['shardShop'])) {
    const shop = { ...state['shardShop'] };
    delete shop['copy_shield_warden'];
    out['shardShop'] = shop;
  }
  return out;
}

/**
 * v17 -> v18: tiers, stars and the Unique tier (DESIGN.md §5). A card's `duplicates` became its
 * star bar fill, which starts at 0; tier, stars and level are kept. A card that showed the unique
 * item at Gold ★6 keeps its tier: the unique item now waits for the Unique tier.
 */
function v17ToV18(state: Record<string, unknown>): Record<string, unknown> {
  if (!isRecord(state['cards']) || !isRecord(state['cards']['owned'])) return { ...state };
  const cards = state['cards'];
  return {
    ...state,
    cards: {
      ...cards,
      owned: Object.fromEntries(
        Object.entries(cards['owned'] as Record<string, unknown>).map(([id, card]) => {
          if (!isRecord(card)) return [id, card];
          const rest: Record<string, unknown> = { ...card, starFill: 0 };
          delete rest['duplicates'];
          return [id, rest];
        }),
      ),
    },
  };
}

/**
 * v16 -> v17: damage comes from cards (DESIGN.md §5). The three damage lines (Copper, Iron and
 * Crystal Edge) and the six Temper / Hardening shelf upgrades are gone. The Money they cost is
 * paid back: every level of a line at its old price (`base * growth^n`, each rounded up like a
 * buy, before any modifier) and the price of every owned upgrade. A card above its tier's new
 * level cap is set to the cap with no XP, so it can tier up at once; stars are kept.
 */
function v16ToV17(state: Record<string, unknown>): Record<string, unknown> {
  let refund = new Decimal(0);
  const out: Record<string, unknown> = { ...state };

  if (isRecord(state['combat'])) {
    const { damageLevels, ...combat } = state['combat'];
    const levels = isRecord(damageLevels) ? damageLevels : {};
    for (const [id, curve] of Object.entries(V16_DAMAGE_LINES)) {
      refund = refund.add(curvePaid(curve, levelOf(levels[id])));
    }
    out['combat'] = combat;
  }

  if (isRecord(state['upgrades'])) {
    const owned = Array.isArray(state['upgrades']['owned']) ? state['upgrades']['owned'] : [];
    const gone = new Set(Object.keys(V16_DAMAGE_UPGRADES));
    for (const id of owned) {
      if (typeof id === 'string' && gone.has(id)) {
        refund = refund.add(V16_DAMAGE_UPGRADES[id as keyof typeof V16_DAMAGE_UPGRADES]);
      }
    }
    out['upgrades'] = {
      ...state['upgrades'],
      owned: owned.filter((id) => !(typeof id === 'string' && gone.has(id))),
    };
  }

  if (isRecord(state['cards']) && isRecord(state['cards']['owned'])) {
    const cards = state['cards'];
    out['cards'] = {
      ...cards,
      owned: Object.fromEntries(
        Object.entries(cards['owned'] as Record<string, unknown>).map(([id, card]) => {
          if (!isRecord(card)) return [id, card];
          const cap = V17_LEVEL_CAPS[String(card['tier'])];
          return cap !== undefined && levelOf(card['level']) > cap
            ? [id, { ...card, level: cap, xp: '0' }]
            : [id, card];
        }),
      ),
    };
  }

  return withMoney(out, refund);
}

/**
 * v14 -> v15: tree levels and the upgrade shelf (DESIGN.md §4). Trees get a level line like
 * the mines; every existing tree starts at level 0 and the plots are kept. No upgrade is owned,
 * and the lifetime Money earned starts at the Money held (the best known lower bound).
 */
function v14ToV15(state: Record<string, unknown>): Record<string, unknown> {
  const production = isRecord(state['production']) ? state['production'] : {};
  const resources = isRecord(state['resources']) ? state['resources'] : {};
  const money = resources['money'];
  const held = typeof money === 'string' && isDecimalString(money) ? money : '0';
  return {
    ...state,
    production: { ...production, treeLevels: {} },
    upgrades: { owned: [], moneyEarned: held },
  };
}

/** The Money curves of save format 14 (a snapshot of the prices of DESIGN.md §3): base and growth. */
const V14_MONEY_CURVES = {
  mines: {
    copper_quarry: { base: 15, growth: 1.3 },
    iron_deeps: { base: 200, growth: 1.32 },
    crystal_grotto: { base: 2500, growth: 1.34 },
  },
} as const;
/** Money a brand-new game starts with at save format 14 (resources.json `startAmount`). */
const V14_START_MONEY = 100;

/** Price of the first `count` purchases of an exponential curve. */
function curveSum(curve: { base: number; growth: number }, count: number): Decimal {
  const n = Math.max(0, Math.floor(count));
  if (!(n > 0)) return new Decimal(0);
  const g = new Decimal(curve.growth);
  return new Decimal(curve.base).mul(g.pow(n).sub(1)).div(g.sub(1));
}

const levelOf = (value: unknown): number => {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * v13 -> v14: the three loops (DESIGN.md §3). Money buys mine levels, plots / slots and damage
 * lines (they cost gems before); the Moss and Ember Sigils became the Summon and Glamour
 * Crystal; the Frost Sigil is a material with the same id. Levels are kept, and the Money the mine
 * levels would cost now is paid back on top of the starting Money, so nothing feels lost. Plots,
 * slots and damage lines are kept too; their Money is paid back once, by v15 -> v16 and v16 -> v17,
 * when they go away.
 * Ids that were about sigils are renamed (skill, Starlight shop item, shard shop bundles).
 */
function v13ToV14(state: Record<string, unknown>): Record<string, unknown> {
  const resources = isRecord(state['resources']) ? { ...state['resources'] } : {};
  const moved = renameKeys(resources, {
    moss_sigil: 'summon_crystal',
    ember_sigil: 'glamour_crystal',
  }) as Record<string, unknown>;

  const production = isRecord(state['production']) ? state['production'] : {};
  const mineLevels = isRecord(production['mineLevels']) ? production['mineLevels'] : {};
  let refund = new Decimal(0);
  for (const [id, curve] of Object.entries(V14_MONEY_CURVES.mines)) {
    refund = refund.add(curveSum(curve, levelOf(mineLevels[id])));
  }
  const held =
    typeof moved['money'] === 'string' && isDecimalString(moved['money'])
      ? new Decimal(moved['money'])
      : new Decimal(0);
  moved['money'] = held.add(V14_START_MONEY).add(refund).toString();

  const out: Record<string, unknown> = { ...state, resources: moved };
  if (isRecord(state['account'])) {
    out['account'] = {
      ...state['account'],
      skills: renameKeys(state['account']['skills'], { sigil_luck: 'crystal_luck' }),
    };
  }
  if (isRecord(state['prestige'])) {
    out['prestige'] = {
      ...state['prestige'],
      shop: renameKeys(state['prestige']['shop'], {
        constellation_sigils: 'constellation_crystals',
      }),
    };
  }
  if ('shardShop' in state) {
    out['shardShop'] = renameKeys(state['shardShop'], {
      moss_sigils: 'summon_crystals',
      ember_sigils: 'glamour_crystals',
    });
  }
  return out;
}

/**
 * v12 -> v13: the account (DESIGN.md §10a) and card enhancements (10b). Accounts start at level
 * 1 with no XP and no skills (XP is earned from now on); no card has enhancements yet.
 */
function v12ToV13(state: Record<string, unknown>): Record<string, unknown> {
  const cards = isRecord(state['cards']) ? state['cards'] : {};
  const owned = isRecord(cards['owned']) ? cards['owned'] : {};
  return {
    ...state,
    account: { xp: '0', level: 1, skills: {}, freeRespecsUsed: 0 },
    cards: {
      ...cards,
      owned: Object.fromEntries(
        Object.entries(owned).map(([id, c]) => [id, isRecord(c) ? { ...c, enhancements: [] } : c]),
      ),
    },
  };
}

/** The cosmetics dungeons drop as their rare item, at save format 10 (a snapshot). */
const V10_DROPPED_COSMETICS = ['holo_hex', 'holo_waves', 'prism_pointer'] as const;

/**
 * v10 -> v11: the Wardrobe (DESIGN.md §8). Rare drops that are cosmetics used to sit in the
 * inventory; now they are owned. The first copy owns the item, the rest are duplicates for its
 * upgrade levels. The inventory counts stay (they are the drop history).
 */
function v10ToV11(state: Record<string, unknown>): Record<string, unknown> {
  const inventory = isRecord(state['inventory']) ? state['inventory'] : {};
  const cosmetics = isRecord(state['cosmetics']) ? state['cosmetics'] : {};
  const owned = isRecord(cosmetics['owned']) ? { ...cosmetics['owned'] } : {};
  for (const id of V10_DROPPED_COSMETICS) {
    const n = Math.floor(Number(inventory[id] ?? 0));
    if (!(n > 0)) continue;
    const had = owned[id];
    if (isRecord(had)) {
      owned[id] = { ...had, copies: Number(had['copies'] ?? 0) + n };
    } else {
      owned[id] = { level: 1, copies: n - 1 };
    }
  }
  return { ...state, cosmetics: { ...cosmetics, owned } };
}

/** Production gem ids at save format 7 (a snapshot, like the other steps). */
const V7_GEMS = [
  'oak_gem',
  'ironbark_gem',
  'moonwillow_gem',
  'copper_gem',
  'iron_gem',
  'grotto_gem',
] as const;

/**
 * v7 -> v8: gem mastery (DESIGN.md §4). Each gem's lifetime total starts at the amount owned.
 * Settled tiers are left out: loading fills them in from the totals and kills (they need the
 * thresholds from the content).
 */
function v7ToV8(state: Record<string, unknown>): Record<string, unknown> {
  const resources = isRecord(state['resources']) ? state['resources'] : {};
  const harvested: Record<string, string> = {};
  for (const id of V7_GEMS) {
    const amount = resources[id];
    if (typeof amount === 'string' && isDecimalString(amount)) harvested[id] = amount;
  }
  return { ...state, mastery: { harvested } };
}

/** v6 -> v7: card health (DESIGN.md §6). Loadouts start at full health and not knocked out. */
function v6ToV7(state: Record<string, unknown>): Record<string, unknown> {
  const combat = isRecord(state['combat']) ? state['combat'] : {};
  return { ...state, combat: { ...combat, loadoutDamage: '0', knockoutSeconds: 0 } };
}

/**
 * v5 -> v6: the woods and ores became gems (DESIGN.md §12, "Resources are carved gems"). Only the
 * ids changed; amounts carry over one to one. Ids are a snapshot of the v0.3 data.
 */
function v5ToV6(state: Record<string, unknown>): Record<string, unknown> {
  return { ...state, resources: renameKeys(state['resources'], GEM_RESOURCES) };
}

const GEM_RESOURCES: Record<string, string> = {
  oak_wood: 'oak_gem',
  ironwood: 'ironbark_gem',
  moonwood: 'moonwillow_gem',
  copper_ore: 'copper_gem',
  iron_ore: 'iron_gem',
  crystal_ore: 'grotto_gem',
};

/**
 * v4 -> v5: cards (Phase 6). Earlier saves owned no cards; they get the three Common cards at
 * Bronze ★1 Lv 1, each leading its job, like a new game. The placeholder example cards were
 * replaced by the beta cards: the Ember Crown (worn on the example main card) now belongs to
 * Dawnblade Regent, so per-card cosmetics move with it. Ids are a snapshot of the v0.3 data.
 */
function v4ToV5(state: Record<string, unknown>): Record<string, unknown> {
  const card = () => ({ tier: 'bronze', stars: 1, level: 1, xp: '0', duplicates: 0 });
  const lead = (main: string) => ({ main, supports: [null, null, null] });
  const cosmetics = isRecord(state['cosmetics']) ? state['cosmetics'] : null;
  const loadout = cosmetics && isRecord(cosmetics['loadout']) ? cosmetics['loadout'] : null;
  const migratedCosmetics =
    cosmetics && loadout
      ? {
          ...cosmetics,
          loadout: {
            ...loadout,
            cards: renameKeys(loadout['cards'], {
              example_fighting_main: 'dawnblade_regent',
              example_fighting_support: 'shield_warden',
            }),
          },
        }
      : state['cosmetics'];
  return {
    ...state,
    cosmetics: migratedCosmetics,
    cards: {
      owned: { ember_squire: card(), apprentice_feller: card(), cave_digger: card() },
      loadouts: {
        fighting: lead('ember_squire'),
        logging: lead('apprentice_feller'),
        mining: lead('cave_digger'),
      },
      shards: 0,
    },
  };
}

/**
 * v3 -> v4: combat (Phase 5). The single `damage` number became damage upgrade levels (nothing
 * could buy damage before, so it was always the starting value); kills per dungeon, the special
 * dungeon attempt and burst gauges were added. Bosses only existed in the Mossy Cellar before, so
 * every earlier kill counts there, and a save with a kill has cleared it (unlocking Iron Deeps).
 * Boss HP is respawned because the boss numbers changed.
 */
function v3ToV4(state: Record<string, unknown>): Record<string, unknown> {
  const rest = { ...state };
  delete rest['damage'];
  const stats = isRecord(state['stats']) ? state['stats'] : {};
  const kills = Math.max(0, Math.floor(Number(stats['bossKills'] ?? 0)) || 0);
  const cleared = Array.isArray(state['clearedDungeons']) ? [...state['clearedDungeons']] : [];
  if (kills > 0 && !cleared.includes('mossy_cellar')) cleared.push('mossy_cellar');
  const gauge = () => ({ gauge: 0, timer: 0 });
  return {
    ...rest,
    clearedDungeons: cleared,
    bossHp: null,
    combat: {
      damageLevels: {},
      kills: kills > 0 ? { mossy_cellar: kills } : {},
      trialAttempt: { elapsedSeconds: 0, dealt: '0' },
      trialBest: {},
    },
    bursts: { fighting: gauge(), logging: gauge(), mining: gauge() },
  };
}

/**
 * v2 -> v3: production moved from "producer id -> plot count" to plots/slots with chosen
 * contents, expansions, unlocked tree kinds and mine levels; dungeon clears are recorded; the
 * placeholder content (example_*) was replaced by the beta content. Ids are a snapshot of the
 * v0.2 and v0.3 data, so this step keeps working whatever the content becomes later.
 */
function v2ToV3(state: Record<string, unknown>): Record<string, unknown> {
  const { producers, ...rest } = state;
  const counts = isRecord(producers) ? producers : {};
  // v0.2 had one start plot per job and no way to buy more; anything above one is an expansion.
  const job = (legacyId: string, newId: string) => {
    const n = Math.max(1, Math.floor(Number(counts[legacyId] ?? 0)) || 0);
    return { expansions: n - 1, plots: Array<string>(n).fill(newId) };
  };
  return {
    ...rest,
    resources: renameKeys(state['resources'], LEGACY_RESOURCES),
    pity: renameKeys(state['pity'], { example_boss: 'root_warden' }),
    activeDungeonId:
      state['activeDungeonId'] === 'example_dungeon' ? 'mossy_cellar' : state['activeDungeonId'],
    production: {
      logging: job('example_tree', 'oak'),
      mining: job('example_mine', 'copper_quarry'),
      unlockedTrees: [],
      mineLevels: {},
    },
    clearedDungeons: [],
  };
}

const LEGACY_RESOURCES: Record<string, string> = {
  example_wood: 'oak_wood',
  example_ore: 'copper_ore',
  example_portal_shard: 'moss_sigil',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Copies a record with some keys renamed; non-records are returned as they are. */
function renameKeys(value: unknown, names: Record<string, string>): unknown {
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [names[k] ?? k, v]));
}

/** Runs every step from `fromVersion` up to `targetVersion`, in order. */
export function migrateState(
  state: unknown,
  fromVersion: number,
  targetVersion: number,
  table: MigrationTable,
): unknown {
  if (!Number.isInteger(fromVersion) || fromVersion < 1) {
    throw new SaveError('invalid-format', `Invalid save version: ${String(fromVersion)}`);
  }
  if (fromVersion > targetVersion) {
    throw new SaveError(
      'future-version',
      `This save is from a newer version of the game (save format ${fromVersion}, this app supports up to ${targetVersion}). Update the game to load it.`,
    );
  }

  let current = state;
  for (let version = fromVersion; version < targetVersion; version++) {
    const step = table[version];
    if (!step) {
      throw new SaveError(
        'missing-migration',
        `No migration from save format ${version} to ${version + 1}.`,
      );
    }
    if (typeof current !== 'object' || current === null || Array.isArray(current)) {
      throw new SaveError('invalid-format', 'Save data is not an object.');
    }
    current = step(current as Record<string, unknown>);
  }
  return current;
}

/** The cosmetics that left the game at save format 28 (a snapshot): the attack slot, every finish, tick and number item, and the Prism Pointer. */
const V28_REMOVED_COSMETICS: ReadonlySet<string> = new Set([
  'gn_finish',
  'gn_attack',
  'gn_tick',
  'gn_number',
  'gt_finish',
  'gt_attack',
  'gt_tick',
  'gt_number',
  'aurora_veil',
  'holo_hex',
  'holo_waves',
  'prism_pointer',
  'verdant_finish',
  'verdant_attack',
  'verdant_tick',
  'verdant_number',
  'vine_finish',
  'vine_attack',
  'vine_tick',
  'vine_number',
  'fern_finish',
  'fern_attack',
  'fern_tick',
  'fern_number',
  'moss_finish',
  'moss_attack',
  'moss_tick',
  'moss_number',
  'blossom_finish',
  'blossom_attack',
  'blossom_tick',
  'blossom_number',
  'core_pulse',
  'power_veins',
  'hex_core',
  'magma_strata',
  'starburst',
  'forge_number',
  'forge_attack',
  'forge_tick',
  'woodcraft_number',
  'woodcraft_attack',
  'woodcraft_tick',
  'starmap_number',
  'starmap_attack',
  'starmap_tick',
  'candy_number',
  'candy_attack',
  'candy_tick',
  'rune_number',
  'rune_attack',
  'rune_tick',
]);
/** The four free starters among them: owned by every save, so nothing is refunded for them. */
const V28_REMOVED_STARTERS: ReadonlySet<string> = new Set([
  'gn_attack',
  'gn_finish',
  'gn_tick',
  'gn_number',
]);
/** The legacy bow skins that left the game at save format 28 (a snapshot). */
const V28_REMOVED_SKINS: ReadonlySet<string> = new Set([
  'legacy-bow-56',
  'legacy-bow-57',
  'legacy-bow-58',
]);
/** What each removed item refunds, per copy owned: the Legacy Gate's duplicate payback, a fifth of a Glamour Scroll (DESIGN.md §7, §8). */
const V28_REFUND_SCROLLS = new Decimal(0.2);

/**
 * v27 -> v28: the cosmetics review (DESIGN.md §8). Removed cosmetics and the three removed bow
 * skins are unequipped and dropped from the owned lists, and each owned copy (the item and its
 * duplicates; not the free starters) pays back a fifth of a Glamour Scroll. The attack slot's
 * loadout entries go with it.
 */
function v27ToV28(state: Record<string, unknown>): Record<string, unknown> {
  const cosmetics = isRecord(state['cosmetics']) ? state['cosmetics'] : {};
  const owned = isRecord(cosmetics['owned']) ? cosmetics['owned'] : {};
  const loadout = isRecord(cosmetics['loadout']) ? cosmetics['loadout'] : {};
  let refunded = new Decimal(0);

  const keptOwned: Record<string, unknown> = {};
  for (const [id, entry] of Object.entries(owned)) {
    if (!V28_REMOVED_COSMETICS.has(id)) {
      keptOwned[id] = entry;
      continue;
    }
    if (V28_REMOVED_STARTERS.has(id)) continue;
    const copies = isRecord(entry) && typeof entry['copies'] === 'number' ? entry['copies'] : 0;
    refunded = refunded.add(V28_REFUND_SCROLLS.mul(1 + Math.max(0, copies)));
  }

  const worn = (eq: unknown): boolean =>
    isRecord(eq) && typeof eq['id'] === 'string' && V28_REMOVED_COSMETICS.has(eq['id']);
  const cleanSlots = (slots: unknown): Record<string, unknown> =>
    Object.fromEntries(
      Object.entries(isRecord(slots) ? slots : {}).filter(
        ([slot, eq]) => slot !== 'attack' && !worn(eq),
      ),
    );
  const cleanCards: Record<string, unknown> = {};
  for (const [card, slots] of Object.entries(isRecord(loadout['cards']) ? loadout['cards'] : {})) {
    const kept = cleanSlots(slots);
    if (Object.keys(kept).length > 0) cleanCards[card] = kept;
  }

  const legacy = Array.isArray(state['legacySkins']) ? state['legacySkins'] : [];
  const keptSkins = legacy.filter((id) => !(typeof id === 'string' && V28_REMOVED_SKINS.has(id)));
  refunded = refunded.add(V28_REFUND_SCROLLS.mul(legacy.length - keptSkins.length));
  const worn_skins = isRecord(state['weaponSkins']) ? state['weaponSkins'] : {};
  const weaponSkins = Object.fromEntries(
    Object.entries(worn_skins).filter(
      ([, skin]) => !(typeof skin === 'string' && V28_REMOVED_SKINS.has(skin)),
    ),
  );

  const resources = isRecord(state['resources']) ? { ...state['resources'] } : {};
  if (refunded.gt(0)) {
    const held = resources['glamour_scroll'];
    const had =
      typeof held === 'string' && isDecimalString(held) ? new Decimal(held) : new Decimal(0);
    resources['glamour_scroll'] = had.add(refunded).toString();
  }
  return {
    ...state,
    resources,
    legacySkins: keptSkins,
    weaponSkins,
    cosmetics: {
      ...cosmetics,
      owned: keptOwned,
      loadout: { ...loadout, slots: cleanSlots(loadout['slots']), cards: cleanCards },
    },
  };
}

/**
 * The scale change of save format 29 (DESIGN.md §14 Readable numbers), a snapshot: how the numbers
 * of format 28 map to the new scale. Money goes through the same power map as the tree, mine and
 * tool line prices (base × growth^n, both mapped), so a player who could or could not afford their
 * next level still can or cannot; lifetime Money through the map of the shelf's lifetime-Money
 * unlocks; gems and lifetime harvests through the gem map that the training prices, the tier-up
 * gems and the mastery thresholds were mapped with.
 */
export const V29_SCALE = {
  /** Money and combat compression: x -> moneyFactor × x^k. */
  k: 0.8475,
  moneyFactor: 0.638,
  lifetimeMoneyFactor: 1.32,
  /** Gems: x -> anchor × (x / anchor)^gem. */
  gemAnchor: 1000,
  gem: 0.68,
  /** Account levels: XP to the next level was 1100 × 1.2^(level − 1). */
  accountGrowthOld: 1.2,
  accountGrowthNew: 1.12,
  /** Depth: a layer's hardness grew by this factor a layer. */
  hardnessGrowthOld: 2.2,
  hardnessGrowthNew: 1.95,
  /** Starlight = ((Σ gems of the run × the gem tier's weight) / divisor) ^ exponent, before and
   *  after (`prestige.json`); the run's gems are moved so the Starlight they give stays. */
  starlightOld: { weights: [1, 10, 100], divisor: 6e10, exponent: 0.4 },
  starlightNew: { weights: [1, 5, 25], divisor: 2.8e7, exponent: 0.45 },
} as const;

/** The gem tier of each production gem (`resources.json`), for the Starlight weights. */
const V29_GEM_TIER: Record<string, number> = {
  oak_gem: 1,
  copper_gem: 1,
  ironbark_gem: 2,
  iron_gem: 2,
  moonwillow_gem: 3,
  grotto_gem: 3,
};

const V29_GEMS = [
  'oak_gem',
  'ironbark_gem',
  'moonwillow_gem',
  'copper_gem',
  'iron_gem',
  'grotto_gem',
] as const;

function decimalOf(value: unknown): Decimal {
  return typeof value === 'string' && isDecimalString(value) ? new Decimal(value) : new Decimal(0);
}

/** `factor × x^k` for x ≥ 1 (amounts under 1 are scaled linearly so nothing jumps). */
function powerMap(x: Decimal, factor: number, k: number): Decimal {
  if (x.lte(0)) return new Decimal(0);
  if (x.lt(1)) return x.mul(factor);
  return x.pow(k).mul(factor);
}

const v29Money = (x: Decimal): Decimal => powerMap(x, V29_SCALE.moneyFactor, V29_SCALE.k);
const v29Gems = (x: Decimal): Decimal =>
  x.lte(0)
    ? new Decimal(0)
    : x.div(V29_SCALE.gemAnchor).pow(V29_SCALE.gem).mul(V29_SCALE.gemAnchor);

/**
 * v28 -> v29: readable numbers (user, 2026-11-12). Every stored number on the old scale moves to the
 * new one: Money (power map of the level prices), gems held and harvested for life (the gem map),
 * the gems a run started from (so the run's Starlight is exactly what it was), lifetime Money (the
 * map of the lifetime-Money unlocks), the hardness broken on each depth layer (the same share of the
 * new layer), and the account XP toward the next level (the same share of the new need). Levels,
 * tiers, stars, floors, kills, Cores, Sigils, scrolls, star dust, Starlight and card XP keep their
 * numbers. The fight in progress starts fresh: the floor's HP, the team's damage, the knocked-out
 * cards and a running trial attempt are cleared.
 */
function v28ToV29(state: Record<string, unknown>): Record<string, unknown> {
  const resources = isRecord(state['resources']) ? { ...state['resources'] } : {};
  if ('money' in resources) resources['money'] = v29Money(decimalOf(resources['money'])).toString();
  for (const gem of V29_GEMS) {
    if (gem in resources) resources[gem] = v29Gems(decimalOf(resources[gem])).toString();
  }

  const mastery = isRecord(state['mastery']) ? { ...state['mastery'] } : {};
  const harvestedOld = isRecord(mastery['harvested']) ? mastery['harvested'] : {};
  const harvested: Record<string, string> = {};
  for (const [id, v] of Object.entries(harvestedOld))
    harvested[id] = v29Gems(decimalOf(v)).toString();
  mastery['harvested'] = harvested;

  // The run's own harvest (since the last Ascension): moved with the gem map, then scaled as a
  // whole so the Starlight it would give is the Starlight it gave before.
  const prestige = isRecord(state['prestige']) ? { ...state['prestige'] } : {};
  const runStartOld = isRecord(prestige['runStart']) ? prestige['runStart'] : {};
  const runOld: Record<string, Decimal> = {};
  for (const id of Object.keys(harvestedOld)) {
    runOld[id] = Decimal.max(0, decimalOf(harvestedOld[id]).sub(decimalOf(runStartOld[id])));
  }
  const weight = (w: readonly number[], id: string): number =>
    w[Math.min(V29_GEM_TIER[id] ?? 1, w.length) - 1]!;
  const { starlightOld: so, starlightNew: sn } = V29_SCALE;
  let pointsOld = new Decimal(0);
  let pointsMapped = new Decimal(0);
  for (const [id, run] of Object.entries(runOld)) {
    pointsOld = pointsOld.add(run.mul(weight(so.weights, id)));
    pointsMapped = pointsMapped.add(v29Gems(run).mul(weight(sn.weights, id)));
  }
  const starlight = pointsOld.div(so.divisor).pow(so.exponent);
  const pointsWanted = starlight.pow(1 / sn.exponent).mul(sn.divisor);
  const scale = pointsMapped.gt(0) ? pointsWanted.div(pointsMapped) : new Decimal(0);
  const runStart: Record<string, string> = {};
  for (const [id, run] of Object.entries(runOld)) {
    // A run's gems are part of the lifetime harvest: where the run needs more, the lifetime grows
    // to hold it (so the Starlight never drops, and a mastery tier may come a little sooner).
    const runNew = v29Gems(run).mul(scale);
    const total = Decimal.max(new Decimal(harvested[id] ?? 0), runNew);
    harvested[id] = total.toString();
    runStart[id] = total.sub(runNew).toString();
  }
  prestige['runStart'] = runStart;

  const upgrades = isRecord(state['upgrades']) ? { ...state['upgrades'] } : {};
  upgrades['moneyEarned'] = powerMap(
    decimalOf(upgrades['moneyEarned']),
    V29_SCALE.lifetimeMoneyFactor,
    V29_SCALE.k,
  ).toString();

  const production = isRecord(state['production']) ? { ...state['production'] } : {};
  const depthOld = isRecord(production['depth']) ? production['depth'] : {};
  const depth: Record<string, unknown> = {};
  for (const [id, d] of Object.entries(depthOld)) {
    if (!isRecord(d)) continue;
    const layer = typeof d['layer'] === 'number' ? d['layer'] : 1;
    const share = Math.pow(V29_SCALE.hardnessGrowthNew / V29_SCALE.hardnessGrowthOld, layer - 1);
    depth[id] = { ...d, progress: decimalOf(d['progress']).mul(share).toString() };
  }
  production['depth'] = depth;

  const account = isRecord(state['account']) ? { ...state['account'] } : {};
  const level = typeof account['level'] === 'number' ? account['level'] : 1;
  const needShare = Math.pow(V29_SCALE.accountGrowthNew / V29_SCALE.accountGrowthOld, level - 1);
  account['xp'] = decimalOf(account['xp']).mul(needShare).toString();

  const combat = isRecord(state['combat']) ? { ...state['combat'] } : {};
  combat['cardDamage'] = {};
  combat['cardsOut'] = [];
  if (isRecord(combat['trialAttempt']))
    combat['trialAttempt'] = { ...combat['trialAttempt'], dealt: '0' };

  return {
    ...state,
    resources,
    mastery,
    prestige,
    upgrades,
    production,
    account,
    combat,
    bossHp: null,
  };
}

/** Every non-Heirloom card id by item type at save format 33 (a snapshot of cards.json). */
const V33_CARDS_BY_KIND: Readonly<Record<string, readonly string[]>> = {
  sword: [
    'ember_squire',
    'brass_vanguard',
    'silver_cavalier',
    'gilded_knight',
    'prism_paladin',
    'dawn_champion',
    'shadow_reaver',
    'jade_vanguard',
    'violet_herald',
    'moon_reaver',
  ],
  dagger: [
    'storm_duelist',
    'alley_cutpurse',
    'bronze_sneak',
    'silver_shiv',
    'whisper_assassin',
    'gleam_phantom',
    'venom_stalker',
    'rose_phantom',
    'sky_gleamer',
    'jade_stalker',
    'bloodletter',
    'violet_viper',
    'frost_viper',
  ],
  greatsword: [
    'dawnblade_regent',
    'rusty_brute',
    'bronze_warden',
    'silver_executioner',
    'gold_warlord',
    'sunbreaker_titan',
    'ruin_tyrant',
    'crown_warden',
    'jade_regent',
    'cobalt_tyrant',
    'spore_tyrant',
    'gloom_maw',
  ],
  logging_axe: [
    'apprentice_feller',
    'grove_keeper',
    'elder_treant',
    'moonwood_dryad',
    'moss_forager',
    'heartwood_warden',
    'rotwood_sovereign',
    'tidal_warden',
    'dusk_feller',
    'rime_feller',
    'blight_feller',
  ],
  pickaxe: [
    'cave_digger',
    'gem_cutter',
    'geode_golem',
    'core_titan',
    'pebble_prospector',
    'prism_delver',
    'lodestone_seer',
    'azure_delver',
    'emerald_seer',
    'ruby_gnawer',
    'void_burrower',
    'amber_gnawer',
  ],
  scythe: [
    'reaper_test',
    'field_reaper',
    'bronze_gleaner',
    'golden_harvester',
    'halfmoon_reaper',
    'mercy_harvester',
    'grim_sovereign',
    'azure_gleaner',
    'bog_reaper',
    'hollow_reaper',
    'frost_reaper',
  ],
  spear: [
    'hollow_spearman',
    'militia_picket',
    'silver_skirmisher',
    'golden_hoplite',
    'shard_strider',
    'valor_pikeman',
    'wraith_impaler',
    'molten_pikeman',
    'rose_sentinel',
    'royal_impaler',
    'cinder_serpent',
    'blood_serpent',
  ],
  lance: [
    'seraph_lancer',
    'stable_squire',
    'bronze_jouster',
    'silver_rider',
    'golden_tilter',
    'mirror_cavalier',
    'dread_horseman',
    'azure_cavalier',
    'midnight_rider',
    'plague_rider',
  ],
  hammer: [
    'grave_hammerer',
    'quarry_smasher',
    'bronze_forgehand',
    'silver_sledger',
    'golden_anvilmaster',
    'facet_crusher',
    'thunder_smith',
    'stormforger',
    'verdant_smith',
    'amethyst_smith',
    'iron_butcher',
  ],
  bow: [
    'fieldhand_archer',
    'bronze_hunter',
    'silver_ranger',
    'golden_sharpshot',
    'rainbow_sniper',
    'seraph_archer',
    'wither_huntress',
    'dawn_archer',
    'night_hunter',
    'abyss_hunter',
    'ember_stalker',
  ],
  staff: [
    'hedge_acolyte',
    'bronze_mystic',
    'silver_mage',
    'golden_sage',
    'kaleido_weaver',
    'sanctum_oracle',
    'hex_warlock',
    'orchid_oracle',
    'rift_mystic',
  ],
};

/**
 * v32 -> v33 (DESIGN.md §8 Card skins): `weaponSkins` (item type -> skin) becomes `cardSkins` (card
 * id -> skin). Every owned card of a type that had a skin chosen takes it, so every card looks as it
 * did before; a type with no owned cards loses its choice, and a type with none chosen adds nothing.
 * Heirloom cards are not in the snapshot: they never wore a skin. Whether a skin is still wearable
 * is checked when the save is read.
 */
function v32ToV33(state: Record<string, unknown>): Record<string, unknown> {
  const cards = isRecord(state['cards']) ? state['cards'] : {};
  const owned = isRecord(cards['owned']) ? cards['owned'] : {};
  const chosen = isRecord(state['weaponSkins']) ? state['weaponSkins'] : {};
  const cardSkins: Record<string, string> = {};
  for (const [kind, skin] of Object.entries(chosen)) {
    if (typeof skin !== 'string') continue;
    for (const id of V33_CARDS_BY_KIND[kind] ?? []) {
      if (id in owned) cardSkins[id] = skin;
    }
  }
  const rest = { ...state };
  delete rest['weaponSkins'];
  return { ...rest, cardSkins };
}

/** A loadout in the old shape (a main card and three supports) as four slots, in the same
 *  left-to-right order, so no team changes. A loadout already in slots is left as it is. */
function slotsOf(loadout: unknown): unknown {
  if (!isRecord(loadout) || Array.isArray(loadout['slots'])) return loadout;
  const supports = Array.isArray(loadout['supports']) ? loadout['supports'] : [];
  const slots = [loadout['main'] ?? null, ...supports].slice(0, 4);
  while (slots.length < 4) slots.push(null);
  return { slots };
}

/**
 * v34 -> v35 (DESIGN.md §5 Loadouts): the fighting loadout and every remembered dungeon loadout
 * (presets) were a main card and three supports; they are four equal slots now, the main card
 * first and the supports after it, so nobody's team changes. Logging and mining loadouts left in
 * the `loadouts` record by older saves are dropped when the save is read, as before. The
 * formation (DESIGN.md §5: slot 1 and 2 are the front row) needs the cards' health, so the step
 * only flags the state (`arrangeFormation`) and `readSave` places the two highest-health cards of
 * each team in front once the cards are known.
 */
function v34ToV35(state: Record<string, unknown>): Record<string, unknown> {
  const each = (record: unknown): unknown =>
    isRecord(record)
      ? Object.fromEntries(Object.entries(record).map(([key, l]) => [key, slotsOf(l)]))
      : record;
  const next = { ...state };
  if (isRecord(state['cards']) && 'loadouts' in state['cards']) {
    next['cards'] = { ...state['cards'], loadouts: each(state['cards']['loadouts']) };
  }
  if (isRecord(state['presets']) && 'dungeons' in state['presets']) {
    next['presets'] = { ...state['presets'], dungeons: each(state['presets']['dungeons']) };
  }
  next['arrangeFormation'] = true;
  return next;
}

/** The shelf's Money prices at save format 35 (a snapshot of the removed `upgrades.json`). */
const V35_SHELF_PRICES: Readonly<Record<string, string>> = {
  keen_axes: '450',
  deep_roots: '51000',
  iron_saws: '3100',
  heartwood_grain: '1100000',
  moonlit_grove: '28000',
  silver_boughs: '14000000',
  lumber_union: '8700',
  fertile_soil: '4800',
  sharp_picks: '370',
  copper_seams: '51000',
  deep_shafts: '3100',
  iron_veins: '1100000',
  glittering_walls: '28000',
  prismatic_lode: '14000000',
  dynamite: '16000',
  rich_ore: '5600',
  battle_cry: '8700',
  tax_collector: '22000',
  cinder_tithe: '500000',
  frost_tithe: '3500000',
  crystal_lure: '34000',
  gleaming_hoard: '780000',
  lumberjack_pact: '7200',
  miner_pact: '7200',
  vanguard_pact: '16000',
  quick_hands: '13000',
  harvest_rhythm: '4000',
  finishing_blow: '360000',
  merchant_ledger: '200000',
  golden_ledger: '5500000',
};

/**
 * v36 -> v37 (DESIGN.md §8 Starter table): Carved Oak replaces Plum Pixel as the starter table, and Plum
 * Pixel stays a table every save owns. Both are owned; a save wearing either has no worn table (the
 * starter shows), and a save wearing another table keeps it.
 */
function v36ToV37(state: Record<string, unknown>): Record<string, unknown> {
  const cosmetics = isRecord(state['cosmetics']) ? { ...state['cosmetics'] } : {};
  const owned = isRecord(cosmetics['owned']) ? { ...cosmetics['owned'] } : {};
  for (const id of ['gn_table', 'oak_table']) {
    if (!isRecord(owned[id])) owned[id] = { level: 1, copies: 1 };
  }
  cosmetics['owned'] = owned;
  const loadout: Record<string, unknown> = isRecord(cosmetics['loadout'])
    ? { ...cosmetics['loadout'] }
    : { cards: {} };
  const slots = isRecord(loadout['slots']) ? { ...loadout['slots'] } : {};
  const worn = slots['table'];
  if (isRecord(worn) && (worn['id'] === 'gn_table' || worn['id'] === 'oak_table'))
    delete slots['table'];
  loadout['slots'] = slots;
  cosmetics['loadout'] = loadout;
  return { ...state, cosmetics };
}

/**
 * v35 -> v36 (DESIGN.md §4 Milestone picks): the upgrade shelf gives way to milestone picks. Every
 * shelf upgrade the save owned, per-run or permanent, pays its Money back once (as the damage-line
 * removal did at v17), and `upgrades.owned` becomes `upgrades.picks`, empty: each milestone
 * already reached asks for its pick when the game opens. The lifetime Money is kept.
 */
function v35ToV36(state: Record<string, unknown>): Record<string, unknown> {
  const upgrades = isRecord(state['upgrades']) ? state['upgrades'] : {};
  const owned = Array.isArray(upgrades['owned']) ? upgrades['owned'] : [];
  let refund = new Decimal(0);
  for (const id of new Set(owned)) {
    const price = typeof id === 'string' ? V35_SHELF_PRICES[id] : undefined;
    if (price) refund = refund.add(price);
  }
  const moneyEarned = upgrades['moneyEarned'];
  return withMoney(
    {
      ...state,
      upgrades: { picks: {}, moneyEarned: typeof moneyEarned === 'string' ? moneyEarned : '0' },
    },
    refund,
  );
}
