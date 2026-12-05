import {
  COSMETIC_SLOTS,
  ITEM_KINDS,
  JOBS,
  RANK_TIERS,
  RARITIES,
  TUTORIAL_ROLES,
  WEAPON_KINDS,
  cardStyle,
  contentSchemas,
} from './schemas';
import { UI_LOOKS_VAULTED, VAULT_TABLE_ID, isUiLookSlot } from './vault';
import type {
  AscensionChallenge,
  Batch,
  ScrollsConfig,
  FeaturesConfig,
  HeirloomsConfig,
  StartersConfig,
  HeirloomTree,
  Bond,
  CampConfig,
  DummyConfig,
  ExpeditionsConfig,
  FarmingConfig,
  Card,
  CardRules,
  CombatConfig,
  Cosmetic,
  CosmeticSet,
  CosmeticSlot,
  Dungeon,
  Mine,
  ModifierData,
  Portal,
  PrestigeConfig,
  CosmeticRules,
  Achievement,
  Quest,
  WebFile,
  WebNode,
  ShardShopItem,
  AccountConfig,
  EnhancementsConfig,
  ProductionConfig,
  Progression,
  Rarity,
  RarityStyle,
  Resource,
  Tree,
  Trial,
  Coin,
  Credit,
  ShellArtTable,
  Training,
  PerkMilestone,
  PerkOption,
  PerksConfig,
  WearRules,
  WeaponSkin,
  WeaponSkinSet,
  ItemsData,
  ItemType,
  Skill,
  SkillsConfig,
  MovesConfig,
  RaidsConfig,
  SpireConfig,
  ArenaConfig,
  RaidBoss,
} from './schemas';
import resourcesJson from './content/resources.json';
import treesJson from './content/trees.json';
import campJson from './content/camp.json';
import dummyJson from './content/dummy.json';
import minesJson from './content/mines.json';
import productionJson from './content/production.json';
import cardsJson from './content/cards.json';
import cardRulesJson from './content/cardRules.json';
import dungeonsJson from './content/dungeons.json';
import trialsJson from './content/trials.json';
import combatJson from './content/combat.json';
import cosmeticsJson from './content/cosmetics.json';
import portalsJson from './content/portals.json';
import raritiesJson from './content/rarities.json';
import batchesJson from './content/batches.json';
import wearRulesJson from './content/wearRules.json';
import setsJson from './content/sets.json';
import progressionJson from './content/progression.json';
import prestigeJson from './content/prestige.json';
import cosmeticRulesJson from './content/cosmeticRules.json';
import achievementsJson from './content/achievements.json';
import accountJson from './content/account.json';
import enhancementsJson from './content/enhancements.json';
import perksJson from './content/perks.json';
import trainingJson from './content/training.json';
import coinsJson from './content/coins.json';
import creditsJson from './content/credits.json';
import shellArtJson from './content/shellArt.json';
import weaponSkinsJson from './content/weaponSkins.json';
import itemsJson from './content/items.json';
import bondsJson from './content/bonds.json';
import expeditionsJson from './content/expeditions.json';
import farmingJson from './content/farming.json';
import challengesJson from './content/challenges.json';
import skillsJson from './content/skills.json';
import movesJson from './content/moves.json';
import raidsJson from './content/raids.json';
import spireJson from './content/spire.json';
import arenaJson from './content/arena.json';
import scrollsJson from './content/scrolls.json';
import heirloomsJson from './content/heirlooms.json';
import startersJson from './content/starters.json';
import questsJson from './content/quests.json';
import webJson from './content/web.json';
import featuresJson from './content/features.json';
import { pauseGlamour } from './features';

export * from './schemas';
export { UI_LOOKS_VAULTED, UI_LOOK_SLOTS, VAULT_TABLE_ID, isUiLookSlot } from './vault';

export interface Content {
  /** Feature switches (`features.json`); a paused feature is hidden, not deleted. */
  features: FeaturesConfig;
  resources: Resource[];
  camp: CampConfig;
  dummy: DummyConfig;
  trees: Tree[];
  mines: Mine[];
  production: ProductionConfig;
  cards: Card[];
  /** Card progression numbers (levels, star-ups, tier-ups, costs, drops). */
  cardRules: CardRules;
  /** The dungeons in the game. */
  dungeons: Dungeon[];
  /** Every dungeon, including those waiting for their theme (`enabled: false`, placeholder
   *  names and drops; DESIGN.md §6 Three new dungeons). */
  allDungeons: Dungeon[];
  /** The tutorial area (not in `dungeons`), or null. */
  tutorialArea: Dungeon | null;
  /** Special dungeons (strength tests). Their ids share the dungeon id space. */
  trials: Trial[];
  /** Raid bosses and their ladder (DESIGN.md §2 Raid bosses). */
  raids: RaidsConfig;
  /** The Spire tower mode. */
  spire: SpireConfig;
  /** The arena, the season clock and the shop Heirlooms (DESIGN.md Arena and raids). */
  arena: ArenaConfig;
  combat: CombatConfig;
  cosmetics: Cosmetic[];
  portals: Portal[];
  rarities: RarityStyle[];
  /** Art batches in order; the first is the base roster's (DESIGN.md §5 Art batches, The base frame). */
  batches: Batch[];
  batchById: ReadonlyMap<string, Batch>;
  wearRules: WearRules;
  sets: CosmeticSet[];
  /** Mastery, tile stages, evolutions and goal rules (DESIGN.md §4, §10, §12). */
  progression: Progression;
  /** Ascension: Starlight gain, the Starlight shop and prestige cosmetics (DESIGN.md §9). */
  prestige: PrestigeConfig;
  /** Cosmetic upgrade levels: max level by rarity, ladders, costs (DESIGN.md §8). */
  cosmeticRules: CosmeticRules;
  /** Every portal, including those waiting for their screen (`enabled: false`); `portals`
   *  holds only the open ones. */
  allPortals: Portal[];
  /** Achievements and their rewards (DESIGN.md §10). */
  achievements: Achievement[];
  /** Quests: what the Goals button lists and pays (DESIGN.md §10 Quests). */
  quests: Quest[];
  questById: ReadonlyMap<string, Quest>;
  /** The skill web: arms and nodes (DESIGN.md §10 The skill web). */
  web: WebFile;
  webNodeById: ReadonlyMap<string, WebNode>;
  /** Shard shop stock (card shards). */
  shardShop: ShardShopItem[];
  /** Account XP, levels, reward track, account tree and respec (DESIGN.md §10a, 16 E7). */
  account: AccountConfig;
  /** Card enhancements (DESIGN.md §10b). */
  enhancements: EnhancementsConfig;
  /** Milestone picks: two perks at each milestone of a repeatable line (DESIGN.md §4). */
  perks: PerksConfig;
  /** Weapon skins: alternate art per weapon kind (weaponSkins.json). */
  weaponSkins: WeaponSkinSet[];
  /** Item types: names per tier and the names of their two Heirlooms (items.json). */
  items: ItemsData;
  /** Item type by kind. */
  itemTypeByKind: ReadonlyMap<string, ItemType>;
  resourceById: ReadonlyMap<string, Resource>;
  dungeonById: ReadonlyMap<string, Dungeon>;
  trialById: ReadonlyMap<string, Trial>;
  raidById: ReadonlyMap<string, RaidBoss>;
  perkMilestoneById: ReadonlyMap<string, PerkMilestone>;
  /** Every perk option by id, with the milestone it belongs to. */
  perkOptionById: ReadonlyMap<string, { milestone: PerkMilestone; option: PerkOption }>;
  /** The training lines of the Dungeons drawer (DESIGN.md §6 Training). */
  training: Training[];
  trainingById: ReadonlyMap<string, Training>;
  /** The coins Money is shown in, smallest first (DESIGN.md §3 Coins). */
  coins: Coin[];
  /** The asset packs used, required credits first (Settings > Help > Credits). */
  credits: Credit[];
  /** Picture frames per table (shell pictures). */
  shellArt: ShellArtTable[];
  treeById: ReadonlyMap<string, Tree>;
  mineById: ReadonlyMap<string, Mine>;
  cardById: ReadonlyMap<string, Card>;
  cosmeticById: ReadonlyMap<string, Cosmetic>;
  rarityById: ReadonlyMap<Rarity, RarityStyle>;
  setById: ReadonlyMap<string, CosmeticSet>;
  /** Weapon kind -> its skins and base art. */
  weaponSkinsByWeapon: ReadonlyMap<string, WeaponSkinSet>;
  /** Legacy skin id -> the weapon kind it is worn on and the skin (weaponSkins.json). */
  legacySkinById: ReadonlyMap<string, { weapon: string; skin: WeaponSkin }>;
  /** The starter item of each slot (validated: exactly one per slot). */
  /** The starter of each slot that has items; a slot with no items yet (finish, tick, number) has none. */
  starterBySlot: Readonly<Partial<Record<CosmeticSlot, Cosmetic>>>;
  /** True while the UI look cosmetics are vaulted (data/vault.ts): their slots show the starter. */
  uiLooksVaulted: boolean;
  /** Bonds between pairs of cards (DESIGN.md §15 Bonds). Save format 27; the rule is not built. */
  bonds: Bond[];
  bondById: ReadonlyMap<string, Bond>;
  /** Expedition trip lengths and places (DESIGN.md §15 Expeditions). Not built. */
  expeditions: ExpeditionsConfig;
  /** Farming posts (DESIGN.md §2 A team farms a finished dungeon). */
  farming: FarmingConfig;
  /** Ascension challenges (DESIGN.md §15). Not built. */
  challenges: AscensionChallenge[];
  /** Duel skills: each weapon type's leaning and the cards that break it (DESIGN.md §6 card duel). */
  skills: SkillsConfig;
  skillById: ReadonlyMap<string, Skill>;
  /** Three attacks per card: kits, tiers, layers and named moves (DESIGN.md §2). */
  moves: MovesConfig;
  /** Scroll sources besides the first clears and chests, and the reveal show (DESIGN.md §3, §7). */
  scrolls: ScrollsConfig;
  /** The Heirloom Gate, Heirloom Scroll sources, tree points and the 22 trees (DESIGN.md §3, §7, §10). */
  heirlooms: HeirloomsConfig;
  starters: StartersConfig;
  /** Heirloom card id -> its tree. */
  heirloomTreeByCard: ReadonlyMap<string, HeirloomTree>;
}

export type RawContent = { [K in keyof typeof contentSchemas]: unknown };

/** Thrown when content data is malformed. `issues` is one human-readable line per problem. */
export class ContentValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(
      `Invalid game data (${issues.length} problem${issues.length === 1 ? '' : 's'}):\n` +
        issues.map((i) => `  - ${i}`).join('\n'),
    );
    this.name = 'ContentValidationError';
  }
}

/** Validates raw content (schemas + cross-references) and returns typed content. */
export function validateContent(rawContent: RawContent, options: ContentOptions = {}): Content {
  const raw = pauseGlamour(rawContent);
  const issues: string[] = [];
  const parsed = {} as {
    [K in keyof typeof contentSchemas]: ReturnType<(typeof contentSchemas)[K]['parse']>;
  };

  for (const key of Object.keys(contentSchemas) as (keyof typeof contentSchemas)[]) {
    const result = contentSchemas[key].safeParse(raw[key]);
    if (result.success) {
      (parsed as Record<string, unknown>)[key] = result.data;
    } else {
      for (const issue of result.error.issues) {
        const path = issue.path.map((p) => (typeof p === 'number' ? `[${p}]` : String(p)));
        issues.push([`${key}.json`, ...path].join(' › ') + `: ${issue.message}`);
      }
    }
  }
  if (issues.length > 0) throw new ContentValidationError(issues);

  const {
    features,
    resources,
    camp,
    dummy,
    trees,
    mines,
    production,
    cards,
    cardRules,
    dungeons,
    trials,
    raids,
    spire,
    arena,
    combat,
    cosmetics,
    portals,
    rarities,
    batches,
    wearRules,
    sets,
    progression,
    prestige,
    cosmeticRules,
    achievements: achievementsFile,
    account,
    enhancements,
    perks,
    training,
    coins,
    credits,
    shellArt,
    weaponSkins,
    items,
    bonds,
    expeditions,
    farming,
    challenges,
    skills,
    moves,
    scrolls,
    heirlooms,
    starters,
    quests: questsFile,
    web,
  } = parsed;
  const allQuests = questsFile.quests;
  const quests = allQuests.filter((q) => !q.feature || features[q.feature]);
  const { achievements, shardShop } = achievementsFile;
  checkReferences({ resources, trees, mines, cards, dungeons, cosmetics, portals }, issues);
  checkCombat({ resources, dungeons, trials, combat }, issues);
  checkProduction({ resources, trees, mines, production, camp, dungeons }, issues);
  checkBatches(batches, cards, issues);
  checkCosmetics(cosmetics, rarities, issues);
  checkSets(cosmetics, sets, issues);
  checkCards({ resources, cards, cardRules }, issues);
  checkItems({ cards, items }, issues);
  checkPrestige({ resources, cosmetics, prestige }, issues);
  checkAchievements(
    { resources, cosmetics, cards, dungeons, trials, achievements, shardShop },
    issues,
  );
  checkQuests({ resources, dungeons, trials, quests }, issues);
  checkWeb({ resources, web }, issues);
  checkAccount({ resources, cosmetics, cards, account, enhancements }, issues);
  checkPerks({ resources, training, perks }, issues);
  checkCosmeticSources(
    { resources, cosmetics, dungeons, portals, prestige, cards, achievements, shardShop, account },
    issues,
  );
  for (const [step, cost] of Object.entries(cosmeticRules.materials)) {
    if (!resources.some((r) => r.id === cost.resource)) {
      issues.push(
        `cosmeticRules.json › materials › ${step} › resource: unknown resource "${cost.resource}"`,
      );
    }
  }
  checkTableUpdate({ cards, dungeons, bonds, expeditions, challenges, resources }, issues);
  checkFarming(farming, resources, issues);
  checkSkills({ cards, skills }, issues);
  checkMoves({ cards, moves, resources, batches }, issues);
  checkRaids({ cards, raids, resources, dungeons, trials }, issues);
  checkArena({ cards, raids, resources, arena }, issues);
  checkHeirlooms({ cards, items, skills, heirlooms, resources, portals, enhancements }, issues);
  checkGemHeirlooms({ cards, resources, progression }, issues);
  checkStarters({ cards, resources, starters }, issues);
  checkWeaponSkins(weaponSkins, issues);
  checkLegacyGates(weaponSkins, portals, issues);
  checkModifiers(
    {
      resources,
      trees,
      mines,
      dungeons,
      trials,
      portals,
      cosmetics,
      sets,
      cards,
      cardRules,
      prestige,
      account,
      enhancements,
      perks,
    },
    issues,
  );
  if (issues.length > 0) throw new ContentValidationError(issues);

  // Dungeons without a theme yet stay out of the game unless asked for (dev builds).
  const openDungeons = options.unreleased ? dungeons : dungeons.filter((d) => d.enabled);

  const starterBySlot = Object.fromEntries(
    COSMETIC_SLOTS.flatMap((slot) => {
      const starter = cosmetics.find((c) => c.starter && c.slot === slot);
      return starter ? [[slot, starter]] : [];
    }),
  ) as Partial<Record<CosmeticSlot, Cosmetic>>;

  // The UI look vault: what is not offered is cut from the lists that offer it, the items turn hidden,
  // and the table starter is the vault table. The save is not touched (ids stay known).
  const vaulted = options.uiLooksVaulted ?? UI_LOOKS_VAULTED;
  const gone = new Set(
    vaulted ? cosmetics.filter((c) => isUiLookSlot(c.slot)).map((c) => c.id) : [],
  );
  if (vaulted) {
    const table = cosmetics.find((c) => c.id === VAULT_TABLE_ID);
    if (table) starterBySlot.table = table;
  }
  const keep = (id: string) => !gone.has(id);
  const vaultedCosmetics = vaulted
    ? cosmetics.map((c) => (gone.has(c.id) ? { ...c, hidden: true } : c))
    : cosmetics;
  const vaultedAchievements = vaulted
    ? achievements.map((a) => ({
        ...a,
        reward: { ...a.reward, cosmetics: a.reward.cosmetics.filter(keep) },
      }))
    : achievements;
  const vaultedPrestige = vaulted
    ? {
        ...prestige,
        rewards: prestige.rewards
          .map((r) => ({ ...r, cosmetics: r.cosmetics.filter(keep) }))
          .filter((r) => r.cosmetics.length > 0),
      }
    : prestige;
  const vaultedAccount = vaulted
    ? {
        ...account,
        rewardTrack: account.rewardTrack.map((r) => ({
          ...r,
          cosmetics: r.cosmetics.filter(keep),
        })),
      }
    : account;
  const vaultedShardShop = vaulted
    ? shardShop.filter((i) => !(i.reward.kind === 'cosmetic' && gone.has(i.reward.cosmetic)))
    : shardShop;
  const vaultPool = (p: Portal): Portal =>
    vaulted && p.kind === 'cosmetics' ? { ...p, pool: p.pool.filter((e) => keep(e.itemId)) } : p;

  return {
    features,
    resources,
    camp,
    dummy,
    trees,
    mines,
    production,
    cards,
    cardRules,
    // The tutorial area is a dungeon of its own kind: the real dungeons' rules (Ascension gain,
    // farming posts, achievements, starters) never see it; the map lists it first.
    dungeons: openDungeons.filter((d) => !d.tutorial),
    tutorialArea: openDungeons.find((d) => d.tutorial) ?? null,
    allDungeons: dungeons,
    trials,
    raids,
    spire,
    arena,
    combat,
    cosmetics: vaultedCosmetics,
    uiLooksVaulted: vaulted,
    portals: portals.filter((p) => p.enabled).map(vaultPool),
    allPortals: portals.map(vaultPool),
    rarities,
    batches,
    batchById: new Map(batches.map((b) => [b.id, b])),
    wearRules,
    sets,
    progression,
    prestige: vaultedPrestige,
    cosmeticRules,
    achievements: vaultedAchievements,
    quests,
    // a quest of a paused feature is not listed or tracked; its saved progress stays (questById keeps it)
    questById: new Map(allQuests.map((q) => [q.id, q])),
    web,
    webNodeById: new Map(web.nodes.map((n) => [n.id, n])),
    shardShop: vaultedShardShop,
    account: vaultedAccount,
    enhancements,
    perks,
    weaponSkins,
    items,
    itemTypeByKind: new Map(items.types.map((t) => [t.kind, t])),
    resourceById: new Map(resources.map((r) => [r.id, r])),
    dungeonById: new Map(openDungeons.map((d) => [d.id, d])),
    trialById: new Map(trials.map((t) => [t.id, t])),
    raidById: new Map(raids.bosses.map((b) => [b.id, b])),
    perkMilestoneById: new Map(perks.milestones.map((m) => [m.id, m])),
    perkOptionById: new Map(
      perks.milestones.flatMap((m) =>
        m.options.map((o) => [o.id, { milestone: m, option: o }] as const),
      ),
    ),
    training,
    trainingById: new Map(training.map((t) => [t.id, t])),
    coins,
    credits,
    shellArt: shellArt.tables,
    treeById: new Map(trees.map((t) => [t.id, t])),
    mineById: new Map(mines.map((m) => [m.id, m])),
    cardById: new Map(cards.map((x) => [x.id, x])),
    cosmeticById: new Map(vaultedCosmetics.map((x) => [x.id, x])),
    rarityById: new Map(rarities.map((r) => [r.id, r])),
    setById: new Map(sets.map((x) => [x.id, x])),
    weaponSkinsByWeapon: new Map(weaponSkins.map((w) => [w.weapon, w])),
    legacySkinById: new Map(
      weaponSkins.flatMap((w) =>
        w.skins.filter((k) => k.legacy).map((k) => [k.id, { weapon: w.weapon, skin: k }] as const),
      ),
    ),
    starterBySlot,
    bonds,
    bondById: new Map(bonds.map((b) => [b.id, b])),
    expeditions,
    farming,
    challenges,
    skills,
    skillById: new Map(skills.skills.map((x) => [x.id, x])),
    moves,
    scrolls,
    heirlooms,
    starters,
    heirloomTreeByCard: new Map(heirlooms.trees.map((t) => [t.card, t])),
  };
}

/**
 * moves.json (DESIGN.md §2 Three attacks per card): every fighting T6 and Heirloom card has its named
 * moves and no other card does, no name is used twice, and the Cores that open skills exist.
 */
function checkMoves(
  c: { cards: Card[]; moves: MovesConfig; resources: Resource[]; batches: Batch[] },
  issues: string[],
): void {
  const named = new Set<string>();
  const top = (card: Card): boolean =>
    card.job === 'fighting' && (card.tier === 'mythic' || card.tier === 'heirloom');
  for (const [cardId, m] of Object.entries(c.moves.cards)) {
    const card = c.cards.find((x) => x.id === cardId);
    if (!card) issues.push(`moves.json › cards › ${cardId}: unknown card`);
    else if (!top(card))
      issues.push(`moves.json › cards › ${cardId}: not a fighting T6 or Heirloom card`);
    for (const n of [m.skill, m.ult]) {
      if (named.has(n)) issues.push(`moves.json › cards › ${cardId}: "${n}" is used twice`);
      named.add(n);
    }
  }
  for (const card of c.cards) {
    if (top(card) && !c.moves.cards[card.id])
      issues.push(`moves.json › cards: no moves for "${card.id}"`);
  }
  for (const [tier, cost] of Object.entries(c.moves.unlock)) {
    if (!c.resources.some((r) => r.id === cost.resource))
      issues.push(`moves.json › unlock › ${tier}: unknown resource "${cost.resource}"`);
  }
  // Directions (DESIGN.md Every card has a direction): every Wood to Prismatic fighting card has a
  // main direction, no two cards of a weapon type share it, and a second trait is another one.
  const mains = new Set<string>();
  for (const card of c.cards) {
    if (card.job !== 'fighting') continue;
    const where = `cards.json › ${card.id}`;
    if (!top(card) && !card.direction) issues.push(`${where} › direction: needs a main direction`);
    if (card.trait && !card.direction) issues.push(`${where} › trait: a trait needs a direction`);
    if (card.trait && card.trait === card.direction)
      issues.push(`${where} › trait: the second trait is not the main direction`);
    if (!card.direction || top(card)) continue;
    const key = `${String(card.item.kind)}:${card.direction}`;
    if (mains.has(key))
      issues.push(`${where} › direction: another ${String(card.item.kind)} is a ${card.direction}`);
    mains.add(key);
  }
  // Factions (DESIGN.md T6 cards belong to factions): one faction and one team bonus per batch;
  // every fighting T6 card has a main direction its side leans to and a second trait, one of the
  // two from its faction's theme, and no two T6 cards of a weapon type share both.
  const batchIds = c.batches.map((b) => b.id);
  for (const b of batchIds) {
    if (!c.moves.factions[b]) issues.push(`moves.json › factions: no faction for batch "${b}"`);
    if (!c.moves.teamBonuses.faction[b])
      issues.push(`moves.json › teamBonuses › faction: no bonus for batch "${b}"`);
  }
  for (const f of [...Object.keys(c.moves.factions), ...Object.keys(c.moves.teamBonuses.faction)])
    if (!batchIds.includes(f)) issues.push(`moves.json › factions › ${f}: unknown batch`);
  const pairs = new Set<string>();
  for (const card of c.cards) {
    if (card.job !== 'fighting' || card.tier !== 'mythic') continue;
    const where = `cards.json › ${card.id}`;
    if (!card.direction || !card.trait) {
      issues.push(`${where} › direction: a T6 card needs a main direction and a second trait`);
      continue;
    }
    const side = card.side ? c.moves.sides[card.side] : undefined;
    if (side && !side.includes(card.direction))
      issues.push(
        `${where} › direction: the ${card.side} side does not lead with ${card.direction}`,
      );
    const theme = c.moves.factions[card.batch ?? batchIds[0] ?? '']?.directions;
    if (theme && !theme.includes(card.direction) && !theme.includes(card.trait))
      issues.push(`${where} › direction: neither part is of its faction's theme`);
    const key = `${String(card.item.kind)}:${card.direction}:${card.trait}`;
    if (pairs.has(key))
      issues.push(
        `${where} › direction: another T6 ${String(card.item.kind)} is ${card.direction} + ${card.trait}`,
      );
    pairs.add(key);
  }
}

/**
 * skills.json (DESIGN.md §6 card duel): skill ids are unique, every weapon and card names a
 * skill that exists, and every card named is a fighting card.
 */
function checkSkills(c: { cards: Card[]; skills: SkillsConfig }, issues: string[]): void {
  const ids = new Set<string>();
  c.skills.skills.forEach((skill, i) => {
    if (ids.has(skill.id)) issues.push(`skills.json › skills › [${i}]: duplicate id "${skill.id}"`);
    ids.add(skill.id);
  });
  for (const [weapon, skill] of Object.entries(c.skills.weapons)) {
    if (!ids.has(skill)) issues.push(`skills.json › weapons › ${weapon}: unknown skill "${skill}"`);
  }
  for (const [cardId, skill] of Object.entries(c.skills.cards)) {
    const card = c.cards.find((x) => x.id === cardId);
    if (!card) issues.push(`skills.json › cards › ${cardId}: unknown card`);
    else if (card.job !== 'fighting')
      issues.push(`skills.json › cards › ${cardId}: not a fighting card`);
    if (!ids.has(skill)) issues.push(`skills.json › cards › ${cardId}: unknown skill "${skill}"`);
  }
}

/**
 * The content of the table update's rules (save format 27): every id is unique and every card and
 * dungeon named exists (dungeons waiting for their theme count).
 */
/** farming.json: unique traits, and the resources a post pays exist. */
function checkFarming(farming: FarmingConfig, resources: { id: string }[], issues: string[]): void {
  const ids = new Set(resources.map((r) => r.id));
  for (const id of ['summon_scroll', 'scroll_fragment', 'herb_bundle']) {
    if (!ids.has(id)) issues.push(`farming.json: needs the resource "${id}"`);
  }
  const seen = new Set<string>();
  for (const t of farming.traits) {
    if (seen.has(t.id)) issues.push(`farming.json › traits: duplicate id "${t.id}"`);
    seen.add(t.id);
    if (t.modifiers.some((m) => !m.stat.startsWith('farm.')))
      issues.push(`farming.json › traits › ${t.id}: a trait may only change farm stats`);
  }
}

function checkTableUpdate(
  c: {
    cards: Card[];
    dungeons: Dungeon[];
    bonds: Bond[];
    expeditions: ExpeditionsConfig;
    challenges: AscensionChallenge[];
    resources: { id: string }[];
  },
  issues: string[],
): void {
  const resourceIds = new Set(c.resources.map((r) => r.id));
  const cardIds = new Set(c.cards.map((x) => x.id));
  const dungeonIds = new Set(c.dungeons.map((d) => d.id));
  c.dungeons.forEach((d, i) => {
    if (d.tutorial) checkTutorial(c, d, `dungeons.json › [${i}] › tutorial`, issues);
  });
  const unique = (file: string, ids: string[]): void => {
    const seen = new Set<string>();
    ids.forEach((x, i) => {
      if (seen.has(x)) issues.push(`${file} › [${i}] › id: duplicate "${x}"`);
      seen.add(x);
    });
  };
  unique(
    'bonds.json',
    c.bonds.map((b) => b.id),
  );
  unique(
    'expeditions.json › places',
    c.expeditions.places.map((p) => p.id),
  );
  unique(
    'challenges.json',
    c.challenges.map((x) => x.id),
  );
  c.bonds.forEach((b, i) =>
    b.cards.forEach((card, j) => {
      if (!cardIds.has(card))
        issues.push(`bonds.json › [${i}] › cards › [${j}]: unknown card "${card}"`);
    }),
  );
  c.expeditions.places.forEach((p, i) => {
    if (!dungeonIds.has(p.dungeon)) {
      issues.push(`expeditions.json › places › [${i}] › dungeon: unknown dungeon "${p.dungeon}"`);
    }
    for (const r of [...p.rewards.materials, ...p.rewards.gems]) {
      if (!resourceIds.has(r.resource)) {
        issues.push(
          `expeditions.json › places › [${i}] › rewards: unknown resource "${r.resource}"`,
        );
      }
    }
  });
  c.challenges.forEach((x, i) =>
    x.targets.forEach((t, j) => {
      if (!dungeonIds.has(t.dungeon)) {
        issues.push(
          `challenges.json › [${i}] › targets › [${j}] › dungeon: unknown dungeon "${t.dungeon}"`,
        );
      } else if (t.floor > c.dungeons.find((d) => d.id === t.dungeon)!.floors) {
        issues.push(
          `challenges.json › [${i}] › targets › [${j}] › floor: ${t.floor} is past the last floor of "${t.dungeon}"`,
        );
      }
    }),
  );
}

function checkProduction(
  c: Pick<Content, 'resources' | 'trees' | 'mines' | 'production' | 'camp' | 'dungeons'>,
  issues: string[],
): void {
  const resources = new Map(c.resources.map((r) => [r.id, r]));
  c.production.forge.recipes.forEach((recipe, i) => {
    const where = `production.json › forge › recipes › [${i}]`;
    for (const r of [...recipe.inputs, recipe.output])
      if (!resources.has(r.resource)) issues.push(`${where}: unknown resource "${r.resource}"`);
    if (c.production.forge.recipes.findIndex((o) => o.id === recipe.id) !== i)
      issues.push(`${where}: duplicate recipe id "${recipe.id}"`);
  });
  // Producer ids are shared by modifier scopes and harvest targets, so they must be unique.
  const treeIds = new Set(c.trees.map((t) => t.id));
  c.mines.forEach((mine, i) => {
    if (treeIds.has(mine.id)) {
      issues.push(`mines.json › [${i}] › id: "${mine.id}" is already a tree id`);
    }
  });

  // Each place needs one material open from the start, or its slots would be empty.
  if (!c.trees.some((t) => t.unlockedByDungeon === null)) {
    issues.push(
      'trees.json: at least one wood must be open from the start (unlockedByDungeon null)',
    );
  }
  if (!c.mines.some((m) => m.unlockedByDungeon === null)) {
    issues.push('mines.json: at least one ore must be open from the start');
  }
  const dungeonIds = new Set(c.dungeons.map((d) => d.id));
  for (const [file, list] of [
    ['trees', c.trees],
    ['mines', c.mines],
  ] as const) {
    list.forEach((m, i) => {
      if (m.unlockedByDungeon && !dungeonIds.has(m.unlockedByDungeon)) {
        issues.push(
          `${file}.json › [${i}] › unlockedByDungeon: unknown dungeon "${m.unlockedByDungeon}"`,
        );
      }
    });
  }
  c.camp.levelCost.forEach((cost, i) => {
    const kind = resources.get(cost.resource)?.kind;
    if (kind && kind !== 'tree_gem' && kind !== 'mine_gem') {
      issues.push(
        `camp.json › levelCost › [${i}] › resource: "${cost.resource}" must be a wood or an ore`,
      );
    }
  });
}

/** Batch ids and kits are unique, and every card's `batch` names a later batch (the first has none). */
function checkBatches(batches: Batch[], cards: Card[], issues: string[]): void {
  const ids = new Set<string>();
  const kits = new Set<string>();
  batches.forEach((b, i) => {
    if (ids.has(b.id)) issues.push(`batches.json › [${i}]: duplicate batch "${b.id}"`);
    if (kits.has(b.kit)) issues.push(`batches.json › [${i}]: kit "${b.kit}" is used twice`);
    ids.add(b.id);
    kits.add(b.kit);
  });
  const base = batches[0]?.id;
  cards.forEach((c, i) => {
    if (!c.batch) return;
    if (c.batch === base)
      issues.push(`cards.json › [${i}] › batch: the base batch "${base}" is no batch field`);
    else if (!ids.has(c.batch))
      issues.push(`cards.json › [${i}] › batch: unknown batch "${c.batch}"`);
  });
}

function checkCosmetics(cosmetics: Cosmetic[], rarities: RarityStyle[], issues: string[]): void {
  for (const slot of COSMETIC_SLOTS) {
    // A slot with no items yet is an empty category (finish, tick, number); one with items has
    // exactly one starter.
    const items = cosmetics.filter((c) => c.slot === slot);
    const starters = items.filter((c) => c.starter);
    if (items.length > 0 && starters.length !== 1) {
      issues.push(
        `cosmetics.json: slot "${slot}" needs exactly one starter item, found ${starters.length}`,
      );
    }
  }
  // A set has at most one item per slot, so "fully equipped" is well defined.
  const seen = new Map<string, number>();
  cosmetics.forEach((c, i) => {
    if (!c.set) return;
    const key = `${c.set}/${c.slot}`;
    const first = seen.get(key);
    if (first !== undefined) {
      issues.push(
        `cosmetics.json › [${i}] › set: set "${c.set}" already has a ${c.slot} item (at [${first}])`,
      );
    } else {
      seen.set(key, i);
    }
  });
  for (const rarity of RARITIES) {
    const count = rarities.filter((r) => r.id === rarity).length;
    if (count !== 1) {
      issues.push(`rarities.json: rarity "${rarity}" needs exactly one entry, found ${count}`);
    }
  }
}

function checkSets(cosmetics: Cosmetic[], sets: CosmeticSet[], issues: string[]): void {
  const ids = new Set<string>();
  sets.forEach((set, i) => {
    if (ids.has(set.id)) issues.push(`sets.json › [${i}] › id: duplicate id "${set.id}"`);
    ids.add(set.id);
    if (!cosmetics.some((c) => c.set === set.id)) {
      issues.push(`sets.json › [${i}] › id: no cosmetic belongs to set "${set.id}"`);
    }
  });
  cosmetics.forEach((c, i) => {
    if (c.set && !ids.has(c.set)) {
      issues.push(`cosmetics.json › [${i}] › set: unknown set "${c.set}" (add it to sets.json)`);
    }
  });
}

/** Milestone pick rules (DESIGN.md §4): every milestone names a line that exists, each line's
 *  levels are distinct, and ids are unique across milestones and options. */
function checkPerks(c: Pick<Content, 'resources' | 'training' | 'perks'>, issues: string[]): void {
  const currency = c.resources.find((r) => r.id === c.perks.currency);
  if (currency?.kind !== 'currency') {
    issues.push(`perks.json › currency: "${c.perks.currency}" must be a currency resource`);
  }
  const lines: Record<string, Set<string>> = {
    training: new Set(c.training.map((t) => t.id)),
  };
  const ids = new Set<string>();
  const levels = new Set<string>();
  c.perks.milestones.forEach((m, i) => {
    const where = `perks.json › milestones › [${i}]`;
    if (!lines[m.line.kind]?.has(m.line.id)) {
      issues.push(`${where} › line: unknown ${m.line.kind} "${m.line.id}"`);
    }
    const key = `${m.line.kind}:${m.line.id}:${m.level}`;
    if (levels.has(key)) issues.push(`${where} › level: two milestones at ${key}`);
    levels.add(key);
    for (const x of [m.id, ...m.options.map((o) => o.id)]) {
      if (ids.has(x)) issues.push(`${where}: duplicate id "${x}"`);
      ids.add(x);
    }
  });
}

/** Modifier scopes must name things that exist, so a typo never silently disables a buff. */
function checkModifiers(
  c: Pick<
    Content,
    | 'resources'
    | 'trees'
    | 'mines'
    | 'dungeons'
    | 'trials'
    | 'portals'
    | 'cosmetics'
    | 'sets'
    | 'cards'
    | 'cardRules'
    | 'prestige'
    | 'account'
    | 'enhancements'
    | 'perks'
  >,
  issues: string[],
): void {
  const known = {
    producer: new Set([...c.trees, ...c.mines].map((x) => x.id)),
    resource: new Set(c.resources.map((x) => x.id)),
    dungeon: new Set([...c.dungeons, ...c.trials].map((x) => x.id)),
    portal: new Set(c.portals.map((x) => x.id)),
  };
  const check = (where: string, modifiers: ModifierData[]): void => {
    modifiers.forEach((m, j) => {
      for (const key of ['producer', 'resource', 'dungeon', 'portal'] as const) {
        const value = m.scope?.[key];
        if (value !== undefined && !known[key].has(value)) {
          issues.push(`${where} › [${j}] › scope › ${key}: unknown ${key} "${value}"`);
        }
      }
    });
  };
  c.cosmetics.forEach((x, i) =>
    check(`cosmetics.json › [${i}] › ownedModifiers`, x.ownedModifiers),
  );
  c.sets.forEach((x, i) => check(`sets.json › [${i}] › modifiers`, x.modifiers));
  c.cards.forEach((x, i) => {
    if (x.job === 'fighting') {
      check(`cards.json › [${i}] › ability › modifiers`, x.ability.modifiers);
      check(`cards.json › [${i}] › teamBonus › modifiers`, x.teamBonus.modifiers);
    } else {
      check(`cards.json › [${i}] › worker › modifiers`, x.worker.modifiers);
    }
  });
  for (const job of JOBS) {
    check(`cardRules.json › abilityGrowth › ${job}`, c.cardRules.abilityGrowth[job]);
  }
  c.perks.milestones.forEach((m, i) =>
    m.options.forEach((o, j) =>
      check(`perks.json › milestones › [${i}] › options › [${j}] › effects`, o.effects),
    ),
  );
  c.prestige.shop.forEach((x, i) => check(`prestige.json › shop › [${i}] › perLevel`, x.perLevel));
  c.account.tree.forEach((x, i) => check(`account.json › tree › [${i}] › perRank`, x.perRank));
  for (const [card, options] of Object.entries(c.enhancements.cards)) {
    options.forEach((o, i) =>
      check(`enhancements.json › cards › ${card} › [${i}] › modifiers`, o.modifiers),
    );
  }
}

/** The account tree, reward track and enhancement lists name things that exist. */
function checkAccount(
  c: Pick<Content, 'resources' | 'cosmetics' | 'cards' | 'account' | 'enhancements'>,
  issues: string[],
): void {
  const ids = new Set(c.account.tree.map((n) => n.id));
  const seen = new Set<string>();
  c.account.tree.forEach((n, i) => {
    if (seen.has(n.id)) issues.push(`account.json › tree › [${i}] › id: duplicate "${n.id}"`);
    seen.add(n.id);
    n.requires.forEach((r, j) => {
      if (!ids.has(r) || r === n.id) {
        issues.push(`account.json › tree › [${i}] › requires › [${j}]: unknown node "${r}"`);
      }
    });
  });
  const resources = new Set(c.resources.map((x) => x.id));
  const cosmetics = new Set(c.cosmetics.map((x) => x.id));
  const levels = new Set<number>();
  c.account.rewardTrack.forEach((e, i) => {
    const where = `account.json › rewardTrack › [${i}]`;
    if (levels.has(e.level)) issues.push(`${where} › level: level ${e.level} is listed twice`);
    levels.add(e.level);
    e.resources.forEach((r, j) => {
      if (!resources.has(r.resource)) {
        issues.push(`${where} › resources › [${j}]: unknown resource "${r.resource}"`);
      }
    });
    e.cosmetics.forEach((id, j) => {
      if (!cosmetics.has(id))
        issues.push(`${where} › cosmetics › [${j}]: unknown cosmetic "${id}"`);
    });
  });
  c.account.rewardRepeat.resources.forEach((r, j) => {
    if (!resources.has(r.resource)) {
      issues.push(
        `account.json › rewardRepeat › resources › [${j}]: unknown resource "${r.resource}"`,
      );
    }
  });
  const cards = new Set(c.cards.map((x) => x.id));
  for (const [card, options] of Object.entries(c.enhancements.cards)) {
    if (!cards.has(card)) issues.push(`enhancements.json › cards › ${card}: unknown card`);
    const optionIds = new Set<string>();
    options.forEach((o, i) => {
      if (optionIds.has(o.id)) {
        issues.push(`enhancements.json › cards › ${card} › [${i}] › id: duplicate "${o.id}"`);
      }
      optionIds.add(o.id);
    });
  }
  for (const card of c.cards) {
    if (!c.enhancements.cards[card.id]) {
      issues.push(`enhancements.json › cards: "${card.id}" has no enhancement options`);
    }
  }
}

/**
 * Every non-starter cosmetic has a source (DESIGN.md §8: dungeon drops, a cosmetics portal,
 * prestige, achievements, the account reward track, the shard shop), and portal pools list items at their own rarity.
 */
function checkCosmeticSources(
  c: Pick<
    Content,
    | 'resources'
    | 'cosmetics'
    | 'dungeons'
    | 'portals'
    | 'prestige'
    | 'cards'
    | 'achievements'
    | 'shardShop'
    | 'account'
  >,
  issues: string[],
): void {
  const sourced = new Set<string>([
    ...c.dungeons.map((d) => d.drops.rare.itemId),
    ...c.prestige.rewards.flatMap((r) => r.cosmetics),
    ...c.achievements.flatMap((a) => a.reward.cosmetics),
    ...c.account.rewardTrack.flatMap((r) => r.cosmetics),
    ...c.shardShop.flatMap((i) => (i.reward.kind === 'cosmetic' ? [i.reward.cosmetic] : [])),
    ...c.portals.filter((p) => p.kind === 'cosmetics').flatMap((p) => p.pool.map((e) => e.itemId)),
  ]);
  c.cosmetics.forEach((x, i) => {
    if (!x.starter && !x.ownedAtStart && !x.hidden && !sourced.has(x.id)) {
      issues.push(
        `cosmetics.json › [${i}]: "${x.id}" has no source (put it in the Wardrobe Gate pool)`,
      );
    }
  });
  const rarityOf = new Map<string, Rarity>([
    ...c.cosmetics.map((x) => [x.id, x.rarity] as const),
    // a card portal lists a card at its grade, which the portal reads as that grade's style
    ...c.cards.map((x) => [x.id, cardStyle(x)] as const),
  ]);
  c.portals.forEach((p, i) =>
    p.pool.forEach((e, j) => {
      const rarity = rarityOf.get(e.itemId);
      if (rarity && rarity !== e.rarity) {
        issues.push(
          `portals.json › [${i}] › pool › [${j}] › rarity: "${e.itemId}" is ${rarity}, not ${e.rarity}`,
        );
      }
    }),
  );
}

/** Web nodes: ids unique, a parent comes first and is in the same arm, one root an arm, resources exist. */
function checkWeb(c: Pick<Content, 'resources'> & { web: WebFile }, issues: string[]): void {
  const resources = new Set(c.resources.map((x) => x.id));
  const seen = new Map<string, WebNode>();
  const roots = new Map<string, number>();
  c.web.nodes.forEach((n, i) => {
    const where = `web.json › nodes › [${i}] (${n.id})`;
    if (seen.has(n.id)) issues.push(`${where}: duplicate id`);
    if (n.parent === null) roots.set(n.arm, (roots.get(n.arm) ?? 0) + 1);
    else {
      const p = seen.get(n.parent);
      if (!p) issues.push(`${where}: parent "${n.parent}" must be listed before it`);
      else if (p.arm !== n.arm) issues.push(`${where}: parent is in another arm`);
    }
    if (n.cost.resource !== 'skill_points' && !resources.has(n.cost.resource)) {
      issues.push(`${where}: unknown resource "${n.cost.resource}"`);
    }
    seen.set(n.id, n);
  });
  for (const arm of c.web.arms) {
    if (roots.get(arm.id) !== 1)
      issues.push(`web.json: arm "${arm.id}" needs exactly one first node`);
  }
}

/** Quest ids are unique and everything they name exists (DESIGN.md §10 Quests). */
function checkQuests(
  c: Pick<Content, 'resources' | 'dungeons' | 'trials'> & { quests: Quest[] },
  issues: string[],
): void {
  const resources = new Set(c.resources.map((x) => x.id));
  const dungeons = new Map(c.dungeons.map((x) => [x.id, x]));
  const trials = new Set(c.trials.map((x) => x.id));
  const seen = new Set<string>();
  c.quests.forEach((q, i) => {
    const where = `quests.json › quests › [${i}]`;
    if (seen.has(q.id)) issues.push(`${where} › id: duplicate "${q.id}"`);
    seen.add(q.id);
    const cond = q.condition;
    if ('dungeon' in cond) {
      const d = dungeons.get(cond.dungeon);
      if (!d && !(cond.kind === 'cleared' && trials.has(cond.dungeon))) {
        issues.push(`${where} › condition › dungeon: unknown dungeon "${cond.dungeon}"`);
      } else if (d && 'floor' in cond && typeof cond.floor === 'number' && cond.floor > d.floors) {
        issues.push(
          `${where} › condition › floor: ${cond.floor} is past the last floor of "${d.id}"`,
        );
      }
    }
    q.reward.forEach((r, j) => {
      if (!resources.has(r.resource)) {
        issues.push(`${where} › reward › [${j}]: unknown resource "${r.resource}"`);
      }
    });
  });
}

/** Achievement and shard shop ids are unique and everything they name exists. */
function checkAchievements(
  c: Pick<
    Content,
    'resources' | 'cosmetics' | 'cards' | 'dungeons' | 'trials' | 'achievements' | 'shardShop'
  >,
  issues: string[],
): void {
  const resources = new Set(c.resources.map((x) => x.id));
  const cosmetics = new Set(c.cosmetics.map((x) => x.id));
  const cards = new Set(c.cards.map((x) => x.id));
  const dungeons = new Set([...c.dungeons, ...c.trials].map((x) => x.id));
  const unique = (where: string, items: { id: string }[]): void => {
    const seen = new Set<string>();
    items.forEach((x, i) => {
      if (seen.has(x.id)) issues.push(`${where} › [${i}] › id: duplicate "${x.id}"`);
      seen.add(x.id);
    });
  };
  unique('achievements.json › achievements', c.achievements);
  unique('achievements.json › shardShop', c.shardShop);
  c.achievements.forEach((a, i) => {
    const where = `achievements.json › achievements › [${i}]`;
    if (a.condition.kind === 'cleared' && !dungeons.has(a.condition.dungeon)) {
      issues.push(`${where} › condition › dungeon: unknown dungeon "${a.condition.dungeon}"`);
    }
    a.reward.cosmetics.forEach((id, j) => {
      if (!cosmetics.has(id)) {
        issues.push(`${where} › reward › cosmetics › [${j}]: unknown cosmetic "${id}"`);
      }
    });
    a.reward.resources.forEach((r, j) => {
      if (!resources.has(r.resource)) {
        issues.push(`${where} › reward › resources › [${j}]: unknown resource "${r.resource}"`);
      }
    });
  });
  c.shardShop.forEach((item, i) => {
    const where = `achievements.json › shardShop › [${i}] › reward`;
    const r = item.reward;
    if (r.kind === 'card' && !cards.has(r.card)) issues.push(`${where}: unknown card "${r.card}"`);
    if (r.kind === 'resource' && !resources.has(r.resource)) {
      issues.push(`${where}: unknown resource "${r.resource}"`);
    }
    if (r.kind === 'cosmetic' && !cosmetics.has(r.cosmetic)) {
      issues.push(`${where}: unknown cosmetic "${r.cosmetic}"`);
    }
  });
}

/** Starlight is the one prestige resource; shop ids are unique; reward cosmetics exist. */
function checkPrestige(
  c: Pick<Content, 'resources' | 'cosmetics' | 'prestige'>,
  issues: string[],
): void {
  const currency = c.resources.find((r) => r.id === c.prestige.currency);
  if (!currency) {
    issues.push(`prestige.json › currency: unknown resource "${c.prestige.currency}"`);
  } else if (currency.kind !== 'prestige') {
    issues.push(
      `prestige.json › currency: "${currency.id}" is ${currency.kind}, expected prestige`,
    );
  }
  c.resources.forEach((r, i) => {
    if (r.kind === 'prestige' && r.id !== c.prestige.currency) {
      issues.push(`resources.json › [${i}] › kind: only the prestige currency can be prestige`);
    }
  });
  const ids = new Set<string>();
  c.prestige.shop.forEach((item, i) => {
    if (ids.has(item.id)) issues.push(`prestige.json › shop › [${i}] › id: duplicate "${item.id}"`);
    ids.add(item.id);
    if (item.perLevel.length === 0 && !item.grants) {
      issues.push(`prestige.json › shop › [${i}]: needs perLevel modifiers or a grants rule`);
    }
    if (item.grants === 'head_start' && item.percent === undefined) {
      issues.push(`prestige.json › shop › [${i}]: head_start needs a percent`);
    }
  });
  const cosmetics = new Set(c.cosmetics.map((x) => x.id));
  c.prestige.rewards.forEach((reward, i) =>
    reward.cosmetics.forEach((id, j) => {
      if (!cosmetics.has(id)) {
        issues.push(
          `prestige.json › rewards › [${i}] › cosmetics › [${j}]: unknown cosmetic "${id}"`,
        );
      }
    }),
  );
}

/** Start cards, star-up and tier-up materials must exist; start cards lead distinct jobs. */
function checkCards(c: Pick<Content, 'resources' | 'cards' | 'cardRules'>, issues: string[]): void {
  // Roster by tier (DESIGN.md §5 Roster): from Wood to Prismatic every weapon type has exactly one
  // card per tier; a side is on T6 and Heirloom cards and only on them.
  for (const kind of ITEM_KINDS) {
    for (const tier of RANK_TIERS.slice(0, 5)) {
      const n = c.cards.filter((x) => x.item.kind === kind && x.tier === tier).length;
      if (n !== 1) issues.push(`cards.json: ${n} ${tier} cards for ${kind}, needs exactly 1`);
    }
  }
  for (const card of c.cards) {
    const top = card.tier === 'mythic' || card.tier === 'heirloom';
    if (top !== (card.side !== undefined)) {
      issues.push(
        `cards.json › ${card.id} › side: T6 and Heirloom cards have a side, no other card has one`,
      );
    }
    if ((card.heirloom === true) !== (card.tier === 'heirloom')) {
      issues.push(
        `cards.json › ${card.id} › tier: an Heirloom card, and only one, is at the heirloom tier`,
      );
    }
  }
  const cards = new Map(c.cards.map((x) => [x.id, x]));
  const jobs = new Set<string>();
  // A worker ability acts on its own place: the game adds the place, data never names one.
  c.cards.forEach((card, i) => {
    if (card.job === 'fighting') return;
    card.worker.modifiers.forEach((m, j) => {
      if (m.scope?.producer !== undefined || m.scope?.resource !== undefined) {
        issues.push(
          `cards.json › [${i}] › worker › modifiers › [${j}] › scope: a worker ability acts on its own place`,
        );
      }
      if (m.scope?.job !== undefined && m.scope.job !== card.job) {
        issues.push(
          `cards.json › [${i}] › worker › modifiers › [${j}] › scope › job: not the card's job`,
        );
      }
    });
  });
  c.cardRules.startCards.forEach((id, i) => {
    const where = `cardRules.json › startCards › [${i}]`;
    const card = cards.get(id);
    if (!card) return issues.push(`${where}: unknown card "${id}"`);
    if (jobs.has(card.job)) issues.push(`${where}: a start card already leads ${card.job}`);
    jobs.add(card.job);
  });
  RANK_TIERS.forEach((tier, i) => {
    const before = RANK_TIERS[i - 1];
    if (before && c.cardRules.levelCaps[tier] < c.cardRules.levelCaps[before]) {
      issues.push(`cardRules.json › levelCaps › ${tier}: caps must not go down`);
    }
  });
}

/** The tutorial area's hand-outs: milestones inside the area, one fewer than the roles, and role cards that are real Wood fighting cards. */
function checkTutorial(
  c: Pick<Content, 'cards' | 'dungeons'>,
  d: Dungeon,
  where: string,
  issues: string[],
): void {
  const t = d.tutorial!;
  const cards = new Map(c.cards.map((x) => [x.id, x]));
  if (t.milestones.length !== TUTORIAL_ROLES.length - 1) {
    issues.push(
      `${where} › milestones: one card per role the starter does not cover (${TUTORIAL_ROLES.length - 1})`,
    );
  }
  t.milestones.forEach((m, i) => {
    if (m > d.floors) issues.push(`${where} › milestones › [${i}]: beyond the last floor`);
    if (i > 0 && m <= t.milestones[i - 1]!) issues.push(`${where} › milestones: must go up`);
  });
  if (d.waveShares && d.waveShares.length !== d.floors - 1) {
    issues.push(
      `${where.replace(/ › tutorial$/, '')} › waveShares: one share per floor below the last (${d.floors - 1})`,
    );
  }
  if (t.milestones.at(-1) !== d.floors) {
    issues.push(`${where} › milestones: the last card comes with the boss (floor ${d.floors})`);
  }
  if ([...t.roleOrder].sort().join() !== [...TUTORIAL_ROLES].sort().join()) {
    issues.push(`${where} › roleOrder: must list each role once`);
  }
  for (const role of TUTORIAL_ROLES) {
    const list = t.roleCards[role];
    if (!list) {
      issues.push(`${where} › roleCards › ${role}: missing`);
      continue;
    }
    list.forEach((id, j) => {
      const card = cards.get(id);
      if (!card)
        return issues.push(`${where} › roleCards › ${role} › [${j}]: unknown card "${id}"`);
      if (card.tier !== 'wood' || card.job !== 'fighting') {
        issues.push(`${where} › roleCards › ${role} › [${j}]: "${id}" is not a Wood fighting card`);
      }
    });
  }
  for (const [kind, role] of Object.entries(t.starterRoles)) {
    if (!WEAPON_KINDS.includes(kind as (typeof WEAPON_KINDS)[number])) {
      issues.push(`${where} › starterRoles: unknown weapon type "${kind}" (${role})`);
    }
  }
  for (const kind of WEAPON_KINDS) {
    if (!t.starterRoles[kind]) issues.push(`${where} › starterRoles › ${kind}: missing`);
  }
}

/** Every item type is listed once and matches its job; every card carries a listed type of its own job. */
function checkItems(c: Pick<Content, 'cards' | 'items'>, issues: string[]): void {
  const kinds = new Map<string, ItemType>();
  c.items.types.forEach((t, i) => {
    if (kinds.has(t.kind)) {
      issues.push(`items.json › types › [${i}] › kind: duplicate "${t.kind}"`);
    }
    kinds.set(t.kind, t);
  });
  c.cards.forEach((card, i) => {
    const t = kinds.get(card.item.kind);
    if (t && t.job !== card.job) {
      issues.push(
        `cards.json › [${i}] › item › kind: "${card.item.kind}" is a ${t.job} item, the card is ${card.job}`,
      );
    }
  });
  // A card's own weapon (DESIGN.md §5 More weapons from the Heirloom candidates): picture letter and
  // name together, on a Mythic or Void card only, one picture per (type, side, letter), every name
  // unique. A card's own picture or name is refused below Mythic/Void, which keeps the one locked
  // model per type from Wood to Gold (DESIGN.md §5 One model per type from Wood to Gold).
  const names = new Map<string, string>();
  const claim = (name: string, where: string): void => {
    const was = names.get(name.toLowerCase());
    if (was) issues.push(`${where}: Heirloom name "${name}" is also ${was}`);
    else names.set(name.toLowerCase(), where);
  };
  c.items.types.forEach((t, i) => {
    claim(t.heirloom, `items.json › types › [${i}] › heirloom`);
  });
  const pictures = new Set<string>();
  c.cards.forEach((card, i) => {
    const where = `cards.json › [${i}]`;
    if (card.starterArt) {
      // a starter weapon (DESIGN.md §2): its own picture, named by `name` alone
      if (card.heirloomArt || card.heirloomName || card.batch || card.heirloom) {
        issues.push(
          `${where}: a starter weapon has no heirloomArt, heirloomName, batch or Heirloom`,
        );
      }
      if (card.tier !== 'mythic') issues.push(`${where} › starterArt: only a T6 card`);
      claim(card.name, `${where} › name`);
      return;
    }
    if (card.shop) {
      // a shop Heirloom (DESIGN.md Arena and raids): its own name, a picture per set and type
      if (!card.heirloom) issues.push(`${where} › shop: only an Heirloom card is sold`);
      if (card.heirloomArt || card.heirloomName || card.batch)
        issues.push(`${where}: a shop Heirloom has no heirloomArt, heirloomName or batch`);
      claim(card.name, `${where} › name`);
      const picture = `${card.item.kind}/${card.shop.set}`;
      if (pictures.has(picture)) issues.push(`${where} › shop: "${picture}" is used twice`);
      pictures.add(picture);
      return;
    }
    if (!card.heirloomArt && !card.heirloomName && !card.batch) return;
    if (card.batch) {
      // a later art batch (DESIGN.md §5 Art batches): its own weapon name, the batch's pictures
      if (card.heirloomArt) issues.push(`${where}: a batch card has no heirloomArt`);
      if (!card.heirloomName) issues.push(`${where}: a batch card needs its heirloomName`);
      else {
        if (card.heirloom && card.heirloomName !== card.name) {
          issues.push(`${where} › heirloomName: an Heirloom's weapon is named as the card`);
        }
        if (!card.heirloom) claim(card.heirloomName, `${where} › heirloomName`);
        else claim(card.name, `${where} › name`);
      }
      if (!card.heirloom && card.tier !== 'mythic') {
        issues.push(`${where} › batch: only a T6 card has its own weapon`);
      }
      if (card.pictureAlt && !card.heirloom) {
        issues.push(`${where} › pictureAlt: only an Heirloom has a second picture`);
      }
      const picture = `${card.item.kind}/${card.side}/${card.batch}/${card.heirloom ? 'h' : 't6'}${card.pictureAlt ? '/alt' : ''}`;
      if (pictures.has(picture)) issues.push(`${where} › batch: "${picture}" is used twice`);
      pictures.add(picture);
      return;
    }
    if (card.heirloom) {
      issues.push(`${where}: an Heirloom card shows its type's Heirloom, not its own weapon`);
      return;
    }
    if (!card.heirloomArt || !card.heirloomName) {
      issues.push(`${where}: heirloomArt and heirloomName go together`);
      return;
    }
    if (card.tier !== 'mythic') {
      issues.push(`${where} › heirloomArt: only a T6 card has its own weapon`);
    }
    const picture = `${card.item.kind}/${card.side}/${card.heirloomArt}`;
    if (pictures.has(picture)) issues.push(`${where} › heirloomArt: "${picture}" is used twice`);
    pictures.add(picture);
    claim(card.heirloomName, `${where} › heirloomName`);
  });
}

/** starters.json: the starters are T6 fighting cards, the seals rise in tier and cost known resources. */
function checkStarters(
  c: { cards: Card[]; resources: { id: string }[]; starters: StartersConfig },
  issues: string[],
): void {
  const all = [...c.starters.base, ...c.starters.special];
  if (new Set(all).size !== all.length) issues.push('starters.json: a card is listed twice');
  for (const id of all) {
    const card = c.cards.find((x) => x.id === id);
    if (!card) issues.push(`starters.json › cards: unknown card "${id}"`);
    else if (card.tier !== 'mythic' || card.heirloom || card.job !== 'fighting') {
      issues.push(`starters.json › cards: "${id}" is not a Mythic or Void fighting card`);
    }
  }
  let last = 0;
  c.starters.seals.forEach((seal, i) => {
    const at = RANK_TIERS.indexOf(seal.tier);
    if (at <= last) issues.push(`starters.json › seals › [${i}]: tiers must rise from Wood`);
    last = at;
    for (const cost of seal.cost) {
      if (!c.resources.some((r) => r.id === cost.resource)) {
        issues.push(`starters.json › seals › [${i}]: unknown resource "${cost.resource}"`);
      }
    }
  });
  if (last !== RANK_TIERS.indexOf('mythic')) {
    issues.push('starters.json › seals: the last seal must lead to the Mythic tier');
  }
}

/**
 * progression.json `gemMastery.gems`: every gem is a production gem with a ladder of the shared
 * length, its Heirloom is a worker Heirloom of the same job outside the shops, and the six worker
 * Heirlooms are each paid by one gem (DESIGN.md: worker Heirlooms are earned by gem mastery).
 */
function checkGemHeirlooms(
  c: { cards: Card[]; resources: Resource[]; progression: Progression },
  issues: string[],
): void {
  const m = c.progression.gemMastery;
  const used = new Map<string, string>();
  for (const [gem, entry] of Object.entries(m.gems)) {
    const where = `progression.json › gemMastery › gems › ${gem}`;
    const res = c.resources.find((r) => r.id === gem);
    if (!res || (res.kind !== 'tree_gem' && res.kind !== 'mine_gem')) {
      issues.push(`${where}: not a wood or ore gem`);
      continue;
    }
    if (entry.thresholds.length !== m.thresholds.length) {
      issues.push(`${where} › thresholds: needs ${m.thresholds.length} tiers`);
    }
    const card = c.cards.find((x) => x.id === entry.heirloom);
    const job = res.kind === 'tree_gem' ? 'logging' : 'mining';
    if (!card || !card.heirloom || card.shop || card.job !== job) {
      issues.push(`${where} › heirloom: "${entry.heirloom}" is not a ${job} Heirloom of the Gate`);
    }
    const other = used.get(entry.heirloom);
    if (other) issues.push(`${where} › heirloom: "${entry.heirloom}" is also paid by ${other}`);
    used.set(entry.heirloom, gem);
  }
  for (const card of c.cards) {
    if (card.heirloom && !card.shop && card.job !== 'fighting' && !used.has(card.id)) {
      issues.push(
        `progression.json › gemMastery › gems: no gem pays the worker Heirloom "${card.id}"`,
      );
    }
  }
}

/**
 * heirlooms.json and the Heirloom cards (DESIGN.md §5 Heirlooms, §7 Heirloom Gate, §10 Heirloom
 * trees): one base Heirloom card per item type (and one more per later art batch), named as items.json names that Heirloom, of
 * its lean side's rarity (Mythic or Void) and its type's job, in no portal pool, with enhancement options; one tree per
 * Heirloom card whose nodes need nodes of the same tree, give skills that exist and cost no more
 * points than an Heirloom earns; the gate's price is a resource.
 */
function checkHeirlooms(
  c: {
    cards: Card[];
    items: ItemsData;
    skills: SkillsConfig;
    heirlooms: HeirloomsConfig;
    resources: { id: string }[];
    portals: Portal[];
    enhancements: EnhancementsConfig;
  },
  issues: string[],
): void {
  const heirloomCards = c.cards.filter((x) => x.heirloom && !x.shop);
  // the base Heirloom of each type is named in items.json; a later batch's Heirloom names itself
  for (const t of c.items.types) {
    const found = heirloomCards.filter((x) => x.item.kind === t.kind && !x.batch && !x.shop);
    if (found.length !== 1) {
      issues.push(`cards.json: ${found.length} base Heirloom cards for ${t.kind}, needs 1`);
    } else if (found[0]!.name !== t.heirloom) {
      issues.push(`cards.json › ${found[0]!.id} › name: the ${t.kind} Heirloom is "${t.heirloom}"`);
    }
  }
  const pooled = new Set(c.portals.flatMap((p) => p.pool.map((e) => e.itemId)));
  for (const card of heirloomCards) {
    if (card.tier !== 'heirloom') {
      issues.push(`cards.json › ${card.id} › tier: an Heirloom card is at the heirloom tier`);
    }
    if (pooled.has(card.id)) issues.push(`portals.json: Heirloom card "${card.id}" is in a pool`);
    if (!c.enhancements.cards[card.id]) {
      issues.push(`enhancements.json › cards: no options for Heirloom card "${card.id}"`);
    }
  }
  const { gate, points, trees } = c.heirlooms;
  if (!c.resources.some((r) => r.id === gate.cost.resource)) {
    issues.push(
      `heirlooms.json › gate › cost › resource: unknown resource "${gate.cost.resource}"`,
    );
  }
  const earned = points.perStar * 6 + points.levels.length;
  const skillIds = new Set(c.skills.skills.map((x) => x.id));
  const seen = new Set<string>();
  trees.forEach((tree, i) => {
    const where = `heirlooms.json › trees › [${i}]`;
    if (!heirloomCards.some((x) => x.id === tree.card)) {
      issues.push(`${where} › card: "${tree.card}" is not an Heirloom card`);
    }
    if (seen.has(tree.card)) issues.push(`${where} › card: a second tree for "${tree.card}"`);
    seen.add(tree.card);
    const ids = new Set<string>();
    tree.nodes.forEach((node, j) => {
      if (ids.has(node.id)) issues.push(`${where} › nodes › [${j}]: duplicate id "${node.id}"`);
      for (const need of node.requires) {
        if (!ids.has(need)) {
          issues.push(`${where} › nodes › [${j}] › requires: "${need}" is not an earlier node`);
        }
      }
      ids.add(node.id);
      if (node.skill && !skillIds.has(node.skill)) {
        issues.push(`${where} › nodes › [${j}] › skill: unknown skill "${node.skill}"`);
      }
    });
    const cost = tree.nodes.reduce((a, n) => a + n.cost, 0);
    if (cost > earned) issues.push(`${where}: costs ${cost} points, an Heirloom earns ${earned}`);
  });
  for (const card of heirloomCards) {
    if (!seen.has(card.id)) issues.push(`heirlooms.json › trees: no tree for "${card.id}"`);
  }
}

/** Dungeons and trials must point at existing things of the right kind. */
function checkCombat(
  c: Pick<Content, 'resources' | 'dungeons' | 'trials' | 'combat'>,
  issues: string[],
): void {
  const resources = new Map(c.resources.map((r) => [r.id, r]));
  const checkResource = (where: string, resource: string, kind: Resource['kind']): void => {
    const res = resources.get(resource);
    if (!res) issues.push(`${where}: unknown resource "${resource}"`);
    else if (res.kind !== kind)
      issues.push(`${where}: "${resource}" is ${res.kind}, expected ${kind}`);
  };

  // Each dungeon is unlocked by an earlier one, so the chain has a start and no loops.
  const earlier = new Set<string>();
  c.dungeons.forEach((d, i) => {
    if (d.unlockedBy !== null && !earlier.has(d.unlockedBy)) {
      issues.push(
        `dungeons.json › [${i}] › unlockedBy: "${d.unlockedBy}" is not a dungeon listed before it`,
      );
    }
    earlier.add(d.id);
    checkResource(
      `dungeons.json › [${i}] › drops › material › resource`,
      d.drops.material.resource,
      'material',
    );
  });

  c.trials.forEach((t, i) => {
    if (earlier.has(t.id))
      issues.push(`trials.json › [${i}] › id: "${t.id}" is already a dungeon id`);
    if (t.unlockedBy !== null && !earlier.has(t.unlockedBy)) {
      issues.push(`trials.json › [${i}] › unlockedBy: unknown dungeon "${t.unlockedBy}"`);
    }
    t.tiers.forEach((tierEntry, j) =>
      tierEntry.rewards.forEach((r, k) =>
        checkResource(
          `trials.json › [${i}] › tiers › [${j}] › rewards › [${k}] › resource`,
          r.resource,
          'material',
        ),
      ),
    );
  });
}

function checkReferences(
  c: Pick<
    Content,
    'resources' | 'trees' | 'mines' | 'cards' | 'dungeons' | 'cosmetics' | 'portals'
  >,
  issues: string[],
): void {
  const duplicates = (file: string, items: { id: string }[]): void => {
    const seen = new Set<string>();
    items.forEach((item, i) => {
      if (seen.has(item.id)) issues.push(`${file}.json › [${i}] › id: duplicate id "${item.id}"`);
      seen.add(item.id);
    });
  };
  duplicates('resources', c.resources);
  duplicates('trees', c.trees);
  duplicates('mines', c.mines);
  duplicates('cards', c.cards);
  duplicates('dungeons', c.dungeons);
  duplicates('cosmetics', c.cosmetics);
  duplicates('portals', c.portals);

  // Tree and mine gems are drawn from their gem art (DESIGN.md §12); other resources have none.
  c.resources.forEach((r, i) => {
    const isGem = r.kind === 'tree_gem' || r.kind === 'mine_gem';
    if (isGem && !r.gem) issues.push(`resources.json › [${i}] › gem: a ${r.kind} needs gem art`);
    if (!isGem && r.gem) issues.push(`resources.json › [${i}] › gem: only gems have gem art`);
  });

  const resources = new Map(c.resources.map((r) => [r.id, r]));
  const cardIds = new Set(c.cards.map((x) => x.id));
  const cosmeticIds = new Set(c.cosmetics.map((x) => x.id));
  const dungeonIds = new Set(c.dungeons.map((x) => x.id));

  const checkProducer = (
    file: 'trees' | 'mines',
    kind: Resource['kind'],
    items: (Tree | Mine)[],
  ): void => {
    items.forEach((item, i) => {
      const out = resources.get(item.resource);
      if (!out) {
        issues.push(`${file}.json › [${i}] › resource: unknown resource "${item.resource}"`);
      } else if (out.kind !== kind) {
        issues.push(
          `${file}.json › [${i}] › resource: "${item.resource}" is ${out.kind}, expected ${kind}`,
        );
      }
    });
  };
  checkProducer('trees', 'tree_gem', c.trees);
  checkProducer('mines', 'mine_gem', c.mines);

  c.mines.forEach((mine, i) => {
    if (mine.unlockedByDungeon && !dungeonIds.has(mine.unlockedByDungeon)) {
      issues.push(
        `mines.json › [${i}] › unlockedByDungeon: unknown dungeon "${mine.unlockedByDungeon}"`,
      );
    }
  });

  c.dungeons.forEach((dungeon, i) => {
    // Every dungeon pays Money by the kill; scrolls come as first-clear purses, chests and floor wins
    // (DESIGN.md §3, §7).
    const dropped = new Set<string>();
    dungeon.drops.currencies.forEach((drop, j) => {
      const where = `dungeons.json › [${i}] › drops › currencies › [${j}] › resource`;
      const res = resources.get(drop.resource);
      if (!res) issues.push(`${where}: unknown resource "${drop.resource}"`);
      else if (res.kind !== 'currency' && res.kind !== 'scroll') {
        issues.push(`${where}: "${drop.resource}" is ${res.kind}, expected currency or scroll`);
      }
      if (dropped.has(drop.resource)) issues.push(`${where}: duplicate "${drop.resource}"`);
      dropped.add(drop.resource);
    });
    dungeon.drops.extraMaterials.forEach((extra, j) => {
      const res = resources.get(extra.resource);
      const where = `dungeons.json › [${i}] › drops › extraMaterials › [${j}] › resource`;
      if (!res) issues.push(`${where}: unknown resource "${extra.resource}"`);
      else if (res.kind !== 'material') {
        issues.push(`${where}: "${extra.resource}" is ${res.kind}, expected material`);
      }
    });
    const paid = (list: { resource: string }[], field: string): void =>
      list.forEach((entry, j) => {
        const res = resources.get(entry.resource);
        const where = `dungeons.json › [${i}] › drops › ${field} › [${j}] › resource`;
        if (!res) issues.push(`${where}: unknown resource "${entry.resource}"`);
        else if (res.kind !== 'currency' && res.kind !== 'scroll') {
          issues.push(`${where}: "${entry.resource}" is ${res.kind}, expected currency or scroll`);
        }
      });
    paid(dungeon.drops.wages, 'wages');
    paid(dungeon.drops.firstClear, 'firstClear');
    const waged = new Set(dungeon.drops.wages.map((w) => w.resource));
    if (waged.size !== dungeon.drops.wages.length) {
      issues.push(`dungeons.json › [${i}] › drops › wages: a resource is listed twice`);
    }
    for (const w of waged) dropped.add(w);
    for (const r of c.resources) {
      if (r.kind === 'currency' && !dropped.has(r.id)) {
        issues.push(`dungeons.json › [${i}] › drops › currencies: "${r.id}" is not dropped`);
      }
    }
    const item = dungeon.drops.rare.itemId;
    if (!cardIds.has(item) && !cosmeticIds.has(item)) {
      issues.push(
        `dungeons.json › [${i}] › drops › rare › itemId: "${item}" is not a known card or cosmetic`,
      );
    }
  });

  c.portals.forEach((portal, i) => {
    const res = resources.get(portal.cost.resource);
    if (!res) {
      issues.push(
        `portals.json › [${i}] › cost › resource: unknown resource "${portal.cost.resource}"`,
      );
    } else if (res.kind !== 'scroll') {
      issues.push(
        `portals.json › [${i}] › cost › resource: "${portal.cost.resource}" is ${res.kind}, expected scroll`,
      );
    }
    // Pity and the 10-pull guarantee pick from the pool at or above their rarity.
    const reaches = (rarity: Rarity): boolean =>
      portal.pool.some((e) => RARITIES.indexOf(e.rarity) >= RARITIES.indexOf(rarity));
    if (portal.pool.length > 0 && !reaches(portal.pity.rarity)) {
      issues.push(
        `portals.json › [${i}] › pity › rarity: no pool item is ${portal.pity.rarity} or better`,
      );
    }
    if (portal.pool.length > 0 && !reaches(portal.tenPullGuarantee)) {
      issues.push(
        `portals.json › [${i}] › tenPullGuarantee: no pool item is ${portal.tenPullGuarantee} or better`,
      );
    }
    if (portal.kind === 'skins') return; // pools of skins are checked by checkLegacyGates
    const valid = portal.kind === 'cards' ? cardIds : cosmeticIds;
    portal.pool.forEach((entry, j) => {
      if (!valid.has(entry.itemId)) {
        issues.push(
          `portals.json › [${i}] › pool › [${j}] › itemId: "${entry.itemId}" is not a known ${portal.kind === 'cards' ? 'card' : 'cosmetic'}`,
        );
      }
    });
  });

  c.cosmetics.forEach((cosmetic, i) => {
    if (cosmetic.exclusiveCard && !cardIds.has(cosmetic.exclusiveCard)) {
      issues.push(
        `cosmetics.json › [${i}] › exclusiveCard: unknown card "${cosmetic.exclusiveCard}"`,
      );
    }
  });
}

/**
 * Each weapon is listed once; skin ids are unique across the file and art ids across the file
 * (with the base arts). A legacy skin has a rarity, any other skin has none; a weapon without
 * base art (a generic kind) holds only legacy skins.
 */
function checkWeaponSkins(sets: WeaponSkinSet[], issues: string[]): void {
  const weapons = new Set<string>();
  const arts = new Set<string>();
  const ids = new Set<string>();
  sets.forEach((set, i) => {
    if (weapons.has(set.weapon)) {
      issues.push(`weaponSkins.json › [${i}] › weapon: duplicate weapon "${set.weapon}"`);
    }
    weapons.add(set.weapon);
    if (set.baseArt) arts.add(set.baseArt);
    set.skins.forEach((skin, j) => {
      const where = `weaponSkins.json › [${i}] › skins › [${j}]`;
      if (ids.has(skin.id)) issues.push(`${where} › id: duplicate skin id "${skin.id}"`);
      ids.add(skin.id);
      if (arts.has(skin.art)) issues.push(`${where} › art: duplicate art id "${skin.art}"`);
      arts.add(skin.art);
      if (skin.legacy && !skin.rarity)
        issues.push(`${where} › rarity: a legacy skin needs a rarity`);
      if (!skin.legacy && skin.rarity) {
        issues.push(`${where} › rarity: only a legacy skin has a rarity`);
      }
      if (!set.baseArt && !skin.legacy) {
        issues.push(`${where} › legacy: a weapon without baseArt holds only legacy skins`);
      }
    });
  });
}

/** Every legacy skin is in a skins portal's pool with its own rarity, and every such pool entry is a legacy skin. */
function checkLegacyGates(sets: WeaponSkinSet[], portals: Portal[], issues: string[]): void {
  const legacy = new Map(
    sets.flatMap((w) => w.skins.filter((k) => k.legacy).map((k) => [k.id, k] as const)),
  );
  const pooled = new Set<string>();
  portals.forEach((portal, i) => {
    if (portal.kind !== 'skins') return;
    portal.pool.forEach((entry, j) => {
      const where = `portals.json › [${i}] › pool › [${j}]`;
      const skin = legacy.get(entry.itemId);
      if (!skin) {
        issues.push(`${where} › itemId: "${entry.itemId}" is not a legacy skin`);
        return;
      }
      if (pooled.has(entry.itemId))
        issues.push(`${where} › itemId: "${entry.itemId}" is pooled twice`);
      pooled.add(entry.itemId);
      if (skin.rarity !== entry.rarity) {
        issues.push(`${where} › rarity: "${entry.itemId}" is ${skin.rarity} in weaponSkins.json`);
      }
    });
  });
  for (const id of legacy.keys()) {
    if (!pooled.has(id))
      issues.push(`weaponSkins.json: legacy skin "${id}" is in no skins portal pool`);
  }
}

/** The raw bundled JSON, before validation (tests use it to build broken variants). */
export function bundledRawContent(): RawContent {
  return {
    resources: resourcesJson,
    camp: campJson,
    dummy: dummyJson,
    trees: treesJson,
    mines: minesJson,
    production: productionJson,
    cards: cardsJson,
    cardRules: cardRulesJson,
    dungeons: dungeonsJson,
    trials: trialsJson,
    raids: raidsJson,
    spire: spireJson,
    arena: arenaJson,
    combat: combatJson,
    cosmetics: cosmeticsJson,
    portals: portalsJson,
    rarities: raritiesJson,
    batches: batchesJson,
    wearRules: wearRulesJson,
    sets: setsJson,
    progression: progressionJson,
    prestige: prestigeJson,
    cosmeticRules: cosmeticRulesJson,
    achievements: achievementsJson,
    account: accountJson,
    enhancements: enhancementsJson,
    perks: perksJson,
    training: trainingJson,
    coins: coinsJson,
    credits: creditsJson,
    shellArt: shellArtJson,
    weaponSkins: weaponSkinsJson,
    items: itemsJson,
    bonds: bondsJson,
    expeditions: expeditionsJson,
    farming: farmingJson,
    challenges: challengesJson,
    skills: skillsJson,
    moves: movesJson,
    scrolls: scrollsJson,
    features: featuresJson,
    heirlooms: heirloomsJson,
    starters: startersJson,
    quests: questsJson,
    web: webJson,
  };
}

/** What `loadContent` may be asked for. */
export interface ContentOptions {
  /** Also open the dungeons that wait for their theme (`enabled: false`), with their
   *  placeholder names and drops. For dev builds and the sim only. */
  unreleased?: boolean;
  /** The UI look vault (data/vault.ts); the default is `UI_LOOKS_VAULTED`. Tests pass false. */
  uiLooksVaulted?: boolean;
}

/** Loads and validates the bundled game data. Call once at startup. */
export function loadContent(options: ContentOptions = {}): Content {
  return validateContent(bundledRawContent(), options);
}

/**
 * arena.json (DESIGN.md Arena and raids): archetype cards are fighting cards, every band's
 * archetypes exist, the bands cover rank 1, the ranks run from Contender up, every shop item is a
 * shop Heirloom of its kind (arena items in the arena, a raid boss's four in that boss's raid) and
 * each shop Heirloom is sold once, a raid boss has a shop, and an arena perk's `vs` tag is carried by
 * some archetype.
 */
function checkArena(
  c: Pick<Content, 'cards' | 'raids' | 'resources' | 'arena'>,
  issues: string[],
): void {
  const a = c.arena;
  const cards = new Map(c.cards.map((x) => [x.id, x]));
  const archetypes = new Map(a.archetypes.map((x) => [x.id, x]));
  if (archetypes.size !== a.archetypes.length) issues.push('arena.json › archetypes: duplicate id');
  a.archetypes.forEach((t, i) =>
    t.cards.forEach((id) => {
      if (cards.get(id)?.job !== 'fighting')
        issues.push(`arena.json › archetypes › [${i}] › cards: "${id}" is not a fighting card`);
    }),
  );
  a.bands.forEach((b, i) =>
    b.archetypes.forEach((id) => {
      if (!archetypes.has(id))
        issues.push(`arena.json › bands › [${i}] › archetypes: unknown archetype "${id}"`);
    }),
  );
  if (!a.bands.some((b) => b.fromRank === 1))
    issues.push('arena.json › bands: no band starts at rank 1');
  const tops = a.ranks.map((r) => r.top);
  if (tops[0] !== null || tops.slice(1).some((t, i) => t === null || (i > 0 && t >= tops[i]!)))
    issues.push('arena.json › ranks: Contender first (top null), then ever better ranks');
  if (a.ranks[a.ranks.length - 1]!.top !== 1) issues.push('arena.json › ranks: the last is rank 1');
  for (const r of a.ranks)
    for (const cost of r.chest.rewards)
      if (!c.resources.some((x) => x.id === cost.resource))
        issues.push(`arena.json › ranks › ${r.id}: unknown resource "${cost.resource}"`);
  const sold = new Set<string>();
  const sell = (id: string, kind: 'arena' | 'raid', set: string | null, where: string): void => {
    const card = cards.get(id);
    if (!card?.shop) issues.push(`${where}: "${id}" is not a shop Heirloom`);
    else {
      if (card.shop.kind !== kind) issues.push(`${where}: "${id}" is not an ${kind} Heirloom`);
      if (set !== null && card.shop.set !== set)
        issues.push(`${where}: "${id}" is of the set "${card.shop.set}", not "${set}"`);
    }
    if (sold.has(id)) issues.push(`${where}: "${id}" is sold twice`);
    sold.add(id);
  };
  const tags = new Set(a.archetypes.flatMap((t) => t.tags));
  a.shop.seasons.forEach((s, i) => {
    if (s.season !== i + 1)
      issues.push(`arena.json › shop › seasons › [${i}]: seasons run 1, 2, 3 ...`);
    s.items.forEach((item, j) => {
      sell(
        item.card,
        'arena',
        `arena_s${s.season}`,
        `arena.json › shop › seasons › [${i}] › [${j}]`,
      );
      if (item.perk?.vs && !tags.has(item.perk.vs))
        issues.push(
          `arena.json › shop › seasons › [${i}] › [${j}] › perk › vs: no archetype has the tag "${item.perk.vs}"`,
        );
    });
  });
  for (const boss of c.raids.bosses) {
    const shop = a.raid.shops[boss.id];
    if (!shop) {
      issues.push(`arena.json › raid › shops: no shop for "${boss.id}"`);
      continue;
    }
    const set = shop.set;
    shop.items.forEach((item, j) => {
      sell(item.card, 'raid', set, `arena.json › raid › shops › ${boss.id} › [${j}]`);
      if (item.perk?.vs)
        issues.push(`arena.json › raid › shops › ${boss.id} › [${j}]: a raid perk has no vs`);
      const card = cards.get(item.card);
      if (card && card.element !== boss.element)
        issues.push(
          `arena.json › raid › shops › ${boss.id} › [${j}]: "${item.card}" is not ${boss.element}`,
        );
    });
  }
  for (const id of Object.keys(a.raid.shops))
    if (!c.raids.bosses.some((b) => b.id === id))
      issues.push(`arena.json › raid › shops: unknown boss "${id}"`);
  for (const card of c.cards)
    if (card.shop && !sold.has(card.id))
      issues.push(`cards.json › ${card.id}: a shop Heirloom nobody sells`);
}

/** raids.json (DESIGN.md §2 Raid bosses): ids are unique and not a dungeon's, ladder cards are real
 *  fighting cards, every ladder score names a boss, and rewards pay real resources. */
function checkRaids(
  c: Pick<Content, 'cards' | 'raids' | 'resources' | 'dungeons' | 'trials'>,
  issues: string[],
): void {
  const bosses = new Set<string>();
  const taken = new Set([...c.dungeons, ...c.trials].map((x) => x.id));
  c.raids.bosses.forEach((b, i) => {
    if (bosses.has(b.id)) issues.push(`raids.json › bosses › [${i}] › id: "${b.id}" is used twice`);
    if (taken.has(b.id))
      issues.push(`raids.json › bosses › [${i}] › id: "${b.id}" is a dungeon id`);
    bosses.add(b.id);
    if ((b.trick.kind === 'shield' || b.trick.kind === 'curse') && b.trick.size > 1)
      issues.push(`raids.json › bosses › [${i}] › trick › size: "${b.id}" must be at most 1`);
  });
  const resources = new Set(c.resources.map((r) => r.id));
  const cards = new Map(c.cards.map((x) => [x.id, x]));
  c.raids.ladder.teams.forEach((t, i) => {
    t.cards.forEach((cardId) => {
      if (cards.get(cardId)?.job !== 'fighting')
        issues.push(
          `raids.json › ladder › teams › [${i}] › cards: "${cardId}" is not a fighting card`,
        );
    });
    for (const boss of Object.keys(t.scores))
      if (!bosses.has(boss))
        issues.push(`raids.json › ladder › teams › [${i}] › scores: unknown boss "${boss}"`);
    for (const boss of bosses)
      if (t.scores[boss] === undefined)
        issues.push(`raids.json › ladder › teams › [${i}] › scores: no score for "${boss}"`);
  });
  c.raids.ladder.rewards.forEach((e, i) =>
    e.rewards.forEach((r) => {
      if (!resources.has(r.resource))
        issues.push(
          `raids.json › ladder › rewards › [${i}] › rewards: unknown resource "${r.resource}"`,
        );
    }),
  );
}
