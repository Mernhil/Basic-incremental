import { DIRECTIONS, RANK_TIERS, RARITIES, styleGrade, type Direction } from '../../../data';
import { gradeLabel } from '../../../game';
import {
  buyHeirloomNode,
  heirloomEntry,
  heirloomTreeInfo,
  LOADOUT_MODES,
  respecHeirloomTree,
  resolveCard,
  TIER_LABELS,
  type GameState,
  type HeirloomTreeInfo,
  type LoadoutMode,
  type TierUp,
} from '../../../game';
import { takeLoadoutRequest } from './loadoutMode';
import { COPY } from '../copy';
import { frame, h } from '../shell/shell';
import { attachTooltip, hide as hideTip, tipTable } from '../shell/tooltip';
import { dealDelay, dealIn, dealTokens } from '../table/motion';
import { createCard, type CardProps } from '../ui/card';
import { ITEM_VIEWBOX } from '../art/items';
import { skinTileMarkup } from './loadoutCards';
import { synergyView } from './synergyModel';
import { tagChips } from '../ui/effectTags';
import { enableLoadoutDrag } from './loadoutDrag';
import type { SkinPickerView } from './cardSkinsModel';
import { watchFit } from '../ui/pixelFit';
import { CARD_ART_W } from '../ui/pixelScale';
import { createSealBlock } from '../ui/sealBlock';
import { createWeaponPanel } from '../ui/weaponPanel';
import { chartSky, chartStar, nodeStyle } from '../ui/skillArt';
import {
  slotChoices,
  type CardEntry,
  type CardsModel,
  type Job,
  type JobLoadout,
  type ModelResult,
} from './cardsModel';
import { CHART, type StarChartView, type StarView } from './skillsModel';
import type { PageContext } from './production';
import './tablePanels.css';
import { createBondsPanel, type Panel } from './tablePanels';
import { keepScroll } from '../ui/keepScroll';
import { setStarText } from '../ui/stars';
import './weaponSkinsTab.css';
import './cards.css';

/**
 * Cards page, "Codex": a Collection tab (filterable grid of every card + a detail panel for the
 * selected one, with its upgrades and loadout buttons) and a Loadouts tab (each job's main card
 * and three supports under its cost cap). All rules come from the CardsModel.
 */

type Tab = 'collection' | 'heirlooms' | 'loadouts' | 'bonds';
type Sort = keyof typeof COPY.cards.sortBy;

const JOB_NAMES: Record<Job, string> = {
  fighting: 'Fighting',
  logging: 'Logging',
  mining: 'Mining',
};
const JOB_ORDER: Job[] = ['fighting', 'logging', 'mining'];
const TIER_ORDER: readonly string[] = RANK_TIERS;
const TIER_NAMES: Record<string, string> = TIER_LABELS;
/**
 * Card widths wanted (CSS px); ui/pixelFit.ts snaps each to a whole pixel scale (DESIGN.md §12).
 * The collection shows the full card (132 x 186 art pixels) four across at 1x and grows to 2x when
 * four fit that big (a 1080p window); the detail card is 2x (264 x 372).
 */
const CARD_WANT = { tile: 264, detail: 264, slot: 132 } as const;
/**
 * The four loadout slots: each card as big as the panel allows, up to 2x (264 CSS px of art), in
 * half steps under the design-size zoom. A slot is the card plus the kit's side room (about 40 px per
 * scale step), and the slots share the row with `LOADOUT_GAP` between them.
 */
const LOADOUT_SLOT_WANT = 264;
const LOADOUT_GAP = 56;
const LOADOUT_SLOTS = 4;
/** CSS px of slot per 1x of card art: 132 for the card and about 40 for the kit's side room. */
const SLOT_PER_SCALE = 172;
/** Cards across the collection grid, and the gap between them (CSS px). */
const GRID_COLUMNS = 4;
const GRID_GAP = 10;
/**
 * The widest the collection grid is measured at when the card scale is picked (CSS px, just under the
 * 1086 that four 2x cards need): a wider window adds columns of cards at the same size, never bigger ones.
 */
const COLLECTION_FIT_MAX = 1080;
/** The weapon tiles beside the detail card: the narrowest they may get, and the gap to the card. */
const DETAIL_SIDE_MIN = 118;
const DETAIL_GAP = 22;
/** The kit picture is this many times as wide as the card it frames (212 / 132 art pixels). */
const KIT_PER_CARD = 212 / 132;
/** The width of a host's content box, for `fitCard`'s `max`. */
function innerWidth(host: HTMLElement): number {
  const style = getComputedStyle(host);
  return host.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
}

const cap1 = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export interface CardsPageContext extends PageContext {
  model: CardsModel;
  /** Plays tier-up moments (star / tier ups, evolutions). */
  onTierUps?: (list: TierUp[]) => void;
  /** Puts the tab bar in the view's title bar (the table style); without it the tabs sit in the page. */
  setTools?: (el: HTMLElement | null) => void;
}

export function createCardsPage(
  page: HTMLElement,
  ctx: CardsPageContext,
): { render(): void; show(tab: Tab, job?: Job): void; opened(from: HTMLElement | null): void } {
  const { content, model } = ctx;
  /** Weapon types in their `items.json` order, for the collection groups. */
  const itemOrder: readonly string[] = content.items.types.map((type) => type.kind);
  page.classList.add('shell-page--cards');
  page.querySelector('.shell-page__title')?.classList.add('sr-only');

  // ---- view state ----
  let tab: Tab = 'collection';
  /** The mode whose loadout the Loadouts tab shows and edits (view state only). */
  let mode: LoadoutMode = 'dungeons';
  /** The loadout last copied (view state only, not saved). */
  let clipboard: { mode: LoadoutMode; slots: (string | null)[] } | null = null;
  let jobFilter: Job | null = null;
  let readyOnly = false;
  let directionFilter: Direction | null = null;
  let sort: Sort = 'rarity';
  let selected: string | null = null;
  /** The Heirloom selected on the Heirlooms tab. */
  let selectedHeirloom: string | null = null;
  const isHeirloom = (id: string): boolean => content.cardById.get(id)?.heirloom === true;
  /** The Enhancements star chart is open under the buttons of the selected card. */
  let enhanceOpen = false;
  /** The card whose weapon skin picker is open (view state only). */
  let skinsOpenFor: string | null = null;
  /** The loadout slot being filled (0 = main, 1..3 supports): its job's cards show to pick from. */
  let pick: { job: Job; slot: number } | null = null;
  let last = '';
  let message = '';
  let ticks: Array<() => void> = [];

  // ---- tabs ----
  const tabBar = h('div', 'cp-tabs');
  tabBar.setAttribute('role', 'tablist');
  tabBar.setAttribute('aria-label', COPY.cards.tabs);
  const tabs: Record<Tab, HTMLButtonElement> = {
    collection: h('button', 'cp-tab', COPY.cards.collectionTab),
    heirlooms: h('button', 'cp-tab', COPY.cards.heirloomsTab),
    loadouts: h('button', 'cp-tab', COPY.cards.loadoutsTab),
    bonds: h('button', 'cp-tab', 'Bonds'),
  };
  const panel = h('div', 'cp-panel');
  panel.setAttribute('role', 'tabpanel');
  panel.id = 'cards-panel';
  (Object.keys(tabs) as Tab[]).forEach((id, i, all) => {
    const b = tabs[id];
    b.type = 'button';
    b.id = `cards-tab-${id}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', panel.id);
    b.addEventListener('click', () => switchTab(id));
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]!;
      switchTab(next);
      tabs[next].focus({ preventScroll: true });
    });
    tabBar.append(b);
  });
  const status = h('p', 'cp-status');
  status.setAttribute('role', 'status');
  // the tab bar lives in the title bar (the table style) or inside the panel's top row
  page.append(panel, status);
  ctx.setTools?.(tabBar);
  const tabsInPage = (head: HTMLElement): void => {
    if (!ctx.setTools) head.append(tabBar);
  };

  function switchTab(next: Tab, job?: Job): void {
    tab = next;
    if (job) jobFilter = job;
    message = '';
    build(undefined, true);
  }

  const act = (result: ModelResult, focusKey?: string): void => {
    if (!result.ok) {
      message = result.reason;
      status.textContent = message;
      return;
    }
    message = result.note ?? '';
    ctx.apply(result.state);
    build(focusKey);
    if (result.tierUps?.length) ctx.onTierUps?.(result.tierUps);
  };

  // ---- card faces ----
  function cardEl(e: CardEntry, state: GameState): HTMLElement {
    const props: CardProps = {
      name: e.name,
      label: JOB_NAMES[e.job],
      job: e.job,
      emblem: e.emblem,
      item: e.item,
      ...(e.owned ? { element: e.element } : {}),
      rank: e.rank,
      rarity: e.rarity,
      face: e.face,
      theme: resolveCard(content, state.cosmetics.loadout, {
        id: e.id,
        rank: e.rank,
        rarity: e.rarity,
      }),
    };
    const view = createCard(props);
    view.el.removeAttribute('aria-label');
    view.el.setAttribute('aria-hidden', 'true');
    const fit = h('span', `cp-fit${e.owned ? ' cp-fit--lv' : ' cp-fit--locked'}`);
    fit.append(view.el);
    return fit;
  }

  // ---- build ----
  /** Rebuilds the panel; the scroll stays where it was unless the player went somewhere new. */
  function build(focusKey?: string, reset = false): void {
    keepScroll(panel, () => buildNow(focusKey), { reset });
  }
  function buildNow(focusKey?: string): void {
    hideTip();
    const state = ctx.state();
    last = model.signature(state);
    ticks = [];
    for (const id of Object.keys(tabs) as Tab[]) {
      tabs[id].setAttribute('aria-selected', String(id === tab));
      tabs[id].tabIndex = id === tab ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', tabs[tab].id);
    const all = model.entries(state);
    // the Collection lists the ladder cards; the Heirlooms have their own tab (DESIGN.md §5)
    const entries = all.filter((e) => !isHeirloom(e.id));
    const heirlooms = all.filter((e) => isHeirloom(e.id));
    if (selected === null || !entries.some((e) => e.id === selected)) {
      selected = (entries.find((e) => e.role?.slot === 0) ?? entries[0])?.id ?? null;
    }
    if (selectedHeirloom === null || !heirlooms.some((e) => e.id === selectedHeirloom)) {
      selectedHeirloom =
        (heirlooms.find((e) => e.role) ?? heirlooms.find((e) => e.owned) ?? heirlooms[0])?.id ??
        null;
    }
    if (tab === 'bonds') {
      const side: Panel = createBondsPanel(ctx);
      const head = h('div', 'cp-head');
      tabsInPage(head);
      const wrap = h('div', 'cp-loadouts');
      side.el.dataset['deal'] = '';
      wrap.append(...(head.childElementCount ? [head] : []), side.el);
      ticks.push(() => side.update());
      panel.replaceChildren(wrap);
    } else {
      panel.replaceChildren(
        tab === 'collection'
          ? collection(state, entries)
          : tab === 'heirlooms'
            ? heirloomsView(state, heirlooms)
            : loadouts(state, all),
      );
    }
    status.textContent = message;
    if (focusKey) {
      // a taken star leaves no Add star button: focus goes to the star line
      const target =
        panel.querySelector<HTMLElement>(`[data-key="${focusKey}"]`) ??
        (focusKey.startsWith('wp-') ? panel.querySelector<HTMLElement>('.wp-stars') : null);
      target?.focus({ preventScroll: true });
    }
  }

  // ---- collection ----
  function collection(state: GameState, entries: CardEntry[]): HTMLElement {
    const wrap = h('div', 'cp-wrap');
    const owned = entries.filter((e) => e.owned).length;
    const el = h('section', 'cp-collection');
    el.setAttribute('aria-label', COPY.cards.collectionTab);

    // the top rows: the tabs and the shard count, then the filters, sort and found count
    const head = h('div', 'cp-head');
    tabsInPage(head);
    const shards = h('span', 'cp-shards bi-num', COPY.cards.shardsLabel(model.shards(state)));
    if (!head.childElementCount) shards.classList.add('cp-shards--tool');
    else head.append(shards);
    const bar = h('div', 'cp-toolbar');
    bar.dataset['deal'] = '';
    const chips = h('div', 'cp-chips');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', COPY.cards.filters);
    const chip = (label: string, on: boolean, key: string, onClick: () => void) => {
      const b = h('button', 'cp-chip', label);
      b.type = 'button';
      b.dataset.key = key;
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => {
        onClick();
        build(key, true);
      });
      return b;
    };
    chips.append(chip(COPY.cards.allJobs, jobFilter === null, 'job-all', () => (jobFilter = null)));
    for (const job of JOB_ORDER) {
      chips.append(chip(JOB_NAMES[job], jobFilter === job, `job-${job}`, () => (jobFilter = job)));
    }
    // the directions, in place of Tank, DPS and Support (DESIGN.md Every card has a direction)
    const dirChips = h('div', 'cp-chips cp-chips--dir');
    dirChips.setAttribute('role', 'group');
    dirChips.setAttribute('aria-label', COPY.cards.directionFilters);
    for (const d of DIRECTIONS) {
      const rule = content.moves.directions[d];
      const b = chip(
        rule.name,
        directionFilter === d,
        `dir-${d}`,
        () => (directionFilter = directionFilter === d ? null : d),
      );
      b.classList.add('cp-chip--dir');
      b.dataset['dir'] = d;
      b.title = COPY.cards.directionFilterTitle(rule.name, rule.text);
      dirChips.append(b);
    }
    const readyCount = entries.filter(isReady).length;
    chips.append(
      chip(COPY.cards.ready(readyCount), readyOnly, 'ready', () => (readyOnly = !readyOnly)),
    );
    const sortLabel = h('label', 'cp-sort');
    sortLabel.append(h('span', '', COPY.cards.sort));
    const select = h('select', 'cp-select');
    select.dataset.key = 'sort';
    for (const [value, label] of Object.entries(COPY.cards.sortBy)) {
      const o = h('option', '', label);
      o.value = value;
      o.selected = value === sort;
      select.append(o);
    }
    select.addEventListener('change', () => {
      sort = select.value as Sort;
      build('sort', true);
    });
    sortLabel.append(select);
    const count = h('span', 'cp-count bi-num', COPY.cards.found(owned, entries.length));
    const tools = h('div', 'cp-tools');
    tools.append(sortLabel, count);
    if (shards.classList.contains('cp-shards--tool')) tools.prepend(shards);
    bar.append(chips, tools, dirChips);

    // grid
    const shown = sorted(
      entries.filter(
        (e) =>
          (!jobFilter || e.job === jobFilter) &&
          (!directionFilter ||
            e.direction?.id === directionFilter ||
            e.trait?.id === directionFilter) &&
          (!readyOnly || isReady(e)),
      ),
    );
    const grid = h('ul', 'cp-grid');
    watchFit(grid, {
      want: CARD_WANT.tile,
      max: () => Math.min(innerWidth(grid), COLLECTION_FIT_MAX),
      row: { count: GRID_COLUMNS, gap: GRID_GAP },
    });
    grid.setAttribute('aria-label', COPY.cards.collectionTab);
    // Owned cards first, then the unowned ones grouped by weapon type, each group with its
    // collected count (UI_RULES §2, Owned cards first).
    const heading = (text: string, key: string): void => {
      const li = h('li', 'cp-group');
      li.dataset.key = key;
      li.append(h('h3', 'cp-group__title', text));
      grid.append(li);
    };
    const mine = shown.filter((e) => e.owned);
    const kinds = [...new Set(shown.map((e) => e.itemKind))].sort(
      (a, b) => itemOrder.indexOf(a) - itemOrder.indexOf(b),
    );
    const groups: Array<{ title: string | null; key: string; list: CardEntry[] }> = [
      {
        title: mine.length > 0 ? COPY.cards.ownedGroup(mine.length) : null,
        key: 'group-owned',
        list: mine,
      },
      ...kinds.flatMap((kind) => {
        const ofKind = shown.filter((e) => e.itemKind === kind);
        const missing = ofKind.filter((e) => !e.owned);
        if (missing.length === 0) return [];
        const have = ofKind.length - missing.length;
        return [
          {
            title: COPY.cards.typeGroup(missing[0]!.itemType, have, ofKind.length),
            key: `group-${kind}`,
            list: missing,
          },
        ];
      }),
    ];
    const cell = (e: CardEntry): void => {
      const li = h('li', 'cp-cell');
      const b = h('button', 'cp-tile');
      b.type = 'button';
      b.dataset.key = `tile-${e.id}`;
      b.setAttribute('aria-pressed', String(e.id === selected));
      // the loadout role is a word for screen readers only: the full-art card carries no chips
      const role =
        (e.direction ? `, ${e.direction.name}` : '') +
        (e.role ? `, ${COPY.cards.slotName(e.role.slot)}` : '');
      const detail = e.owned
        ? `${COPY.cards.rankText(TIER_NAMES[e.rank.tier]!, e.rank.stars)}, ${COPY.cards.level} ${e.level}${role}${isReady(e) ? `, ${COPY.cards.readyTag}` : ''}`
        : COPY.cards.notFound;
      b.setAttribute('aria-label', COPY.cards.tileLabel(e.name, detail));
      b.append(cardEl(e, state));
      if (isReady(e)) {
        const ready = h('span', 'cp-ready', '▲');
        ready.setAttribute('aria-hidden', 'true');
        b.append(ready);
      }
      b.addEventListener('click', () => {
        if (selected !== e.id) {
          enhanceOpen = false;
        }
        selected = e.id;
        message = '';
        build(`tile-${e.id}`);
      });
      li.append(b);
      grid.append(li);
    };
    for (const g of groups) {
      if (g.title) heading(g.title, g.key);
      g.list.forEach(cell);
    }
    el.append(...(head.childElementCount ? [head] : []), bar, grid);
    const pick = entries.find((e) => e.id === selected);
    wrap.append(el, pick ? detailPanel(state, pick) : h('div'));
    return wrap;
  }

  // ---- the Heirlooms (DESIGN.md §5 Heirlooms, §10 Heirloom trees; UI_RULES §2, pick 2e) ----
  function heirloomsView(state: GameState, list: CardEntry[]): HTMLElement {
    const wrap = h('div', 'cp-wrap cp-wrap--heirlooms');
    const el = h('section', 'cp-collection');
    el.setAttribute('aria-label', COPY.cards.heirloomsLabel);
    const head = h('div', 'cp-head');
    tabsInPage(head);
    const grid = h('ul', 'cp-grid cp-grid--heirlooms');
    watchFit(grid, {
      want: CARD_WANT.slot,
      max: () => innerWidth(grid),
      row: { count: 8, gap: GRID_GAP },
    });
    grid.setAttribute('aria-label', COPY.cards.heirloomsLabel);
    // grouped by weapon type in the shared type order (UI_RULES §2 Grouped by weapon type)
    for (const kind of itemOrder) {
      const ofKind = list.filter((e) => e.itemKind === kind);
      if (ofKind.length === 0) continue;
      // a type's Heirlooms together under its heading
      const li = h('li', 'cp-hgroup');
      const pair = h('div', 'cp-hgroup__cards');
      li.append(
        h(
          'h3',
          'cp-group__title',
          COPY.cards.heirloomGroup(
            ofKind[0]!.itemType,
            ofKind.filter((e) => e.owned).length,
            ofKind.length,
          ),
        ),
      );
      li.append(pair);
      grid.append(li);
      for (const e of ofKind) {
        const card = content.cardById.get(e.id)!;
        const info = heirloomEntry(state, content, card);
        const cell = h('div', 'cp-cell cp-cell--heirloom');
        const b = h('button', 'cp-tile');
        b.type = 'button';
        b.dataset.key = `tile-${e.id}`;
        b.dataset['heirloom'] = e.id;
        b.setAttribute('aria-pressed', String(e.id === selectedHeirloom));
        const shardText = COPY.cards.heirloomShards(info.stars, info.shards, info.need);
        b.setAttribute('aria-label', COPY.cards.tileLabel(e.name, shardText));
        b.append(cardEl(e, state));
        b.addEventListener('click', () => {
          if (selectedHeirloom !== e.id) enhanceOpen = false;
          selectedHeirloom = e.id;
          message = '';
          build(`tile-${e.id}`);
        });
        const bar = h('span', 'cp-shardbar px-well');
        bar.setAttribute('aria-hidden', 'true');
        const fill = h('i');
        fill.style.width = `${Math.round(info.progress * 100)}%`;
        bar.append(fill);
        cell.append(b, bar, h('span', 'cp-shardtext bi-num', shardText));
        pair.append(cell);
      }
    }
    el.append(...(head.childElementCount ? [head] : []), grid);
    const pick = list.find((e) => e.id === selectedHeirloom);
    wrap.append(el, pick ? heirloomDetail(state, pick) : h('div'));
    return wrap;
  }

  /**
   * Where each node of a tree sits around the card (UI_RULES §2, pick 2e): the capstone above it,
   * the two paths up its sides (the larger node over the smaller one), the root below it. Each
   * label sits on the side no path leaves from, so no line crosses a label: outward for the side
   * gems, above the capstone, below the root.
   */
  const GEM_SLOT: Record<string, { area: 'top' | 'left' | 'right' | 'bottom'; label: string }> = {
    capstone: { area: 'top', label: 'above' },
    large_a: { area: 'left', label: 'left' },
    small_a: { area: 'left', label: 'left' },
    large_b: { area: 'right', label: 'right' },
    small_b: { area: 'right', label: 'right' },
    root: { area: 'bottom', label: 'below' },
  };

  function heirloomDetail(state: GameState, e: CardEntry): HTMLElement {
    const card = content.cardById.get(e.id)!;
    const info = heirloomEntry(state, content, card);
    const tree = heirloomTreeInfo(state, content, e.id);
    const side = COPY.summon.heirloomSide[info.side] ?? info.side;
    const { el, body } = frame(
      e.name,
      COPY.cards.heirloomSub(e.itemType, side, cap1(e.element ?? '')),
    );
    el.classList.add('cp-detail', 'cp-heirloom');
    el.dataset['deal'] = '';
    if (tree) body.append(treeHead(e, tree));
    const stage = h('div', 'cp-arch');
    const areas = {
      top: h('div', 'cp-arch__top'),
      left: h('div', 'cp-arch__side cp-arch__side--left'),
      right: h('div', 'cp-arch__side cp-arch__side--right'),
      bottom: h('div', 'cp-arch__bottom'),
    };
    const cardBox = h('div', 'cp-arch__card');
    // the card at 1x (176 CSS px), so the gems and their labels have room on both sides
    watchFit(cardBox, { want: 176, max: () => 176 });
    cardBox.append(cardEl(e, state));
    stage.append(areas.top, areas.left, cardBox, areas.right, areas.bottom);
    if (tree) {
      const stones = new Map<string, HTMLElement>();
      for (const n of tree.nodes) {
        const slot = GEM_SLOT[n.node.id];
        if (!slot) continue;
        const name = n.node.name ?? COPY.cards.gemName[n.node.id] ?? n.node.id;
        const stateWord = COPY.cards.gemState[n.state] ?? n.state;
        const gem = h(
          'button',
          `cp-gem cp-gem--${slot.label} is-${n.state}${n.affordable ? ' is-affordable' : ''}`,
        );
        gem.type = 'button';
        gem.dataset.key = `gem-${n.node.id}`;
        if (n.node.id === 'capstone') gem.classList.add('cp-gem--cap');
        gem.setAttribute(
          'aria-label',
          COPY.cards.gemLabel(name, n.node.description, n.node.cost, stateWord),
        );
        gem.disabled = !n.affordable;
        const diamond = h('i', 'cp-gem__stone');
        diamond.setAttribute('aria-hidden', 'true');
        stones.set(n.node.id, diamond);
        const label = h('span', 'cp-gem__label');
        label.setAttribute('aria-hidden', 'true');
        label.append(
          h('b', 'cp-gem__name', name),
          h(
            'span',
            'cp-gem__what',
            `${n.node.description} · ${n.state === 'bought' ? stateWord : COPY.cards.gemCost(n.node.cost)}`,
          ),
        );
        gem.append(diamond, label);
        gem.addEventListener('click', () => {
          const r = buyHeirloomNode(ctx.state(), content, e.id, n.node.id);
          if (r.ok) act({ ok: true, state: r.state }, `gem-${n.node.id}`);
        });
        areas[slot.area].append(gem);
      }
      // the paths: drawn from stone edge to stone edge once laid out, again on every resize
      const svgNs = 'http://www.w3.org/2000/svg';
      const lines = document.createElementNS(svgNs, 'svg');
      lines.setAttribute('class', 'cp-arch__lines');
      lines.setAttribute('aria-hidden', 'true');
      stage.prepend(lines);
      const bought = new Set(tree.nodes.filter((n) => n.state === 'bought').map((n) => n.node.id));
      const draw = (): void => {
        const box = stage.getBoundingClientRect();
        if (box.width === 0) return;
        lines.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
        const centre = (id: string): { x: number; y: number; r: number } | null => {
          const s = stones.get(id)?.getBoundingClientRect();
          if (!s) return null;
          // a diamond's corner is half its diagonal from its centre
          return {
            x: s.left - box.left + s.width / 2,
            y: s.top - box.top + s.height / 2,
            r: s.width / 2 + 3,
          };
        };
        lines.replaceChildren();
        for (const n of tree.tree.nodes) {
          for (const req of n.requires) {
            const a = centre(req);
            const z = centre(n.id);
            if (!a || !z) continue;
            const len = Math.hypot(z.x - a.x, z.y - a.y) || 1;
            const ux = (z.x - a.x) / len;
            const uy = (z.y - a.y) / len;
            const line = document.createElementNS(svgNs, 'line');
            line.setAttribute('x1', String(a.x + ux * a.r));
            line.setAttribute('y1', String(a.y + uy * a.r));
            line.setAttribute('x2', String(z.x - ux * z.r));
            line.setAttribute('y2', String(z.y - uy * z.r));
            if (bought.has(req) && bought.has(n.id)) line.setAttribute('class', 'is-on');
            lines.append(line);
          }
        }
      };
      requestAnimationFrame(draw);
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(draw).observe(stage);
    }
    body.append(stage);
    if (!e.owned) body.append(h('p', 'frame__muted px-tile cp-locked', COPY.cards.heirloomLocked));
    // the shard line: toward the unlock, then each star
    const shard = h('div', 'cp-shardline');
    const top = h('div', 'cp-shardline__top');
    top.append(
      setStarText(
        h('span'),
        info.need === null
          ? COPY.cards.heirloomShards(info.stars, 0, null)
          : COPY.cards.heirloomShardLine(info.stars),
      ),
      h('b', 'bi-num', info.need === null ? '' : `${info.shards} / ${info.need}`),
    );
    const track = h('div', 'px-well cp-shardline__track');
    const fill = h('i');
    fill.style.width = `${Math.round(info.progress * 100)}%`;
    track.append(fill);
    shard.append(top, track);
    body.append(shard);
    const stats = h('dl', 'cp-stats');
    for (const t of e.stats.tiles) {
      const d = h('div', 'px-tile cp-fact');
      if (t.title) d.title = t.title;
      d.append(h('dt', '', t.label), h('dd', '', t.value));
      stats.append(d);
    }
    body.append(stats);
    if (e.owned) cardActions(state, e, body);
    return el;
  }

  function treeHead(e: CardEntry, tree: HeirloomTreeInfo): HTMLElement {
    const row = h('div', 'cp-treehead');
    const name = h('p', 'cp-treehead__name');
    name.append(
      h('b', 'px-display', tree.tree.name),
      h('span', 'bi-num', COPY.cards.treePoints(tree.free, tree.earned)),
    );
    row.append(name);
    if (tree.spent > 0) {
      const b = h('button', 'button button--ghost cp-respec', COPY.cards.respec);
      b.type = 'button';
      b.dataset.key = 'respec';
      b.title = COPY.cards.respecLabel;
      b.addEventListener('click', () =>
        act({ ok: true, state: respecHeirloomTree(ctx.state(), e.id) }, 'respec'),
      );
      row.append(b);
    }
    return row;
  }

  /** A star-up can be taken now. */
  const isReady = (e: CardEntry): boolean => Boolean(e.next?.ready);

  function sorted(list: CardEntry[]): CardEntry[] {
    const rarity = (e: CardEntry) => RARITIES.indexOf(e.rarity);
    // "Stars": the most stars first, then the higher tier
    const rank = (e: CardEntry) => e.rank.stars * 10 + TIER_ORDER.indexOf(e.rank.tier);
    const by: Record<Sort, (a: CardEntry, b: CardEntry) => number> = {
      rarity: (a, b) => rarity(b) - rarity(a),
      rank: (a, b) => rank(b) - rank(a),
      level: (a, b) => b.level - a.level,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    // owned first, then the chosen order, then job order for ties
    return [...list].sort(
      (a, b) =>
        Number(b.owned) - Number(a.owned) ||
        by[sort](a, b) ||
        JOB_ORDER.indexOf(a.job) - JOB_ORDER.indexOf(b.job),
    );
  }

  // ---- detail panel ----
  function detailPanel(state: GameState, e: CardEntry): HTMLElement {
    // "tier · job · role" on the right of the name
    // a starter weapon is labelled so (DESIGN.md §2 Starter weapon), a label only
    const parts = [
      e.starter ? COPY.starter.tierLabel : gradeLabel(styleGrade(e.rarity)),
      JOB_NAMES[e.job],
    ];
    if (e.owned && e.role) parts.push(COPY.cards.slotName(e.role.slot));
    const { el, body } = frame(e.name, parts.join(' · '));
    el.classList.add('cp-detail');
    el.dataset['deal'] = '';

    // the card at 2x with its large level badge, and the weapon panel's tiles beside it
    // (DESIGN.md §5, §11); the card's whole scale is picked on this row
    const main = h('div', 'cp-detail__main');
    // the column holds the whole kit picture (ornaments too): 212 art pixels per 132 of the card, so
    // the card is picked for the room left; when the 2x card does not fit beside the tiles the tiles go under it
    watchFit(main, {
      want: CARD_WANT.detail,
      max: () => {
        const room = innerWidth(main);
        const beside = room - DETAIL_SIDE_MIN - DETAIL_GAP;
        const stacked = beside / KIT_PER_CARD < CARD_WANT.detail;
        main.classList.toggle('is-stacked', stacked);
        return (stacked ? room : beside) / KIT_PER_CARD;
      },
    });
    const face = cardEl(e, state);
    const cardCol = h('div', 'cp-detail__card');
    cardCol.append(face);
    const side = h('div', 'cp-detail__side');
    if (!e.owned) {
      side.append(h('p', 'frame__muted px-tile cp-locked', COPY.cards.lockedDetail));
    } else {
      const panel = createWeaponPanel({
        variant: 'card',
        content,
        state: ctx.state,
        act: (kind) => {
          act(model.upgrade(ctx.state(), e.id, kind), `wp-${kind}`);
        },
      });
      if (panel.overlay) face.append(panel.overlay);
      const seals = createSealBlock({
        content,
        state: ctx.state,
        apply: (next) => {
          ctx.apply(next);
          build();
        },
      });
      // the seals come first: a sealed starter's one thing to do, beside its weapon panel
      side.append(seals.el, panel.el);
      const update = (): void => {
        const entry = entryOf(e.id);
        if (entry) panel.update(entry);
        seals.update(e.id);
      };
      ticks.push(update);
      update();
    }
    main.append(cardCol, side);

    // main ability, support effect and cost as three tiles
    const facts = h('dl', 'cp-facts3');
    const fact = (label: string, value: string) => {
      const d = h('div', 'px-tile cp-fact');
      d.append(h('dt', '', label), h('dd', '', value));
      facts.append(d);
    };
    if (e.job === 'fighting') {
      if (e.direction)
        fact(
          COPY.cards.directionFact,
          e.trait
            ? COPY.cards.directionWithTrait(e.direction.name, e.trait.name)
            : e.direction.name,
        );
      if (e.combatRole) fact(COPY.cards.roleFact, COPY.cards.combatRoles[e.combatRole]);
      fact(COPY.cards.ability, e.ability);
      fact(COPY.cards.teamBonus, e.teamBonus);
      fact(COPY.cards.cost, String(e.cost));
    } else {
      // a worker: its one ability and where it works (placed from the Production page)
      fact(COPY.cards.workerAbility, e.ability);
      fact(COPY.cards.worksAt, e.workplace ?? COPY.cards.notWorking);
    }
    // damage, health, hit speed and crits, with the compare line (DESIGN.md §5 Show the stats)
    const stats = h('dl', 'cp-stats');
    for (const t of e.stats.tiles) {
      const d = h('div', 'px-tile cp-fact');
      if (t.title) d.title = t.title;
      d.append(h('dt', '', t.label), h('dd', '', t.value));
      stats.append(d);
    }
    body.append(main);
    const skins = e.owned ? model.skins(state, e.id) : null;
    if (skins) body.append(skinPanel(state, e, skins));
    body.append(stats);
    if (e.stats.compare) body.append(h('p', 'cp-compare', e.stats.compare));
    body.append(facts);

    if (e.owned) cardActions(state, e, body);
    return el;
  }

  /** The weapon skin picker of an owned card: a toggle, and when open a grid of skins (DESIGN.md §8 Card skins). */
  function skinPanel(state: GameState, e: CardEntry, v: SkinPickerView): HTMLElement {
    const S = COPY.cardSkins;
    const open = skinsOpenFor === e.id;
    const wrap = h('div', 'cp-skins');
    const toggle = h('button', 'button button--ghost cp-skins__toggle', S.toggle(v.wornName));
    toggle.type = 'button';
    toggle.dataset.key = 'skins-toggle';
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-controls', 'cp-skins-grid');
    toggle.addEventListener('click', () => {
      skinsOpenFor = open ? null : e.id;
      build('skins-toggle');
    });
    wrap.append(toggle);
    if (!open) return wrap;
    const grid = h('ul', 'ws-grid cp-skins__grid');
    grid.id = 'cp-skins-grid';
    grid.setAttribute('aria-label', S.skinsGroup);
    for (const tile of v.tiles) {
      const li = h('li');
      const key = `skin-${tile.id ?? 'original'}`;
      const b = h(
        'button',
        `ws-tile${tile.worn ? ' is-worn' : ''}${tile.locked ? ' is-locked' : ''}`,
      );
      b.type = 'button';
      b.dataset.key = key;
      b.setAttribute('aria-pressed', String(tile.worn));
      b.setAttribute('aria-label', S.tileLabel(tile.name, tile.worn, tile.lockedNote));
      if (tile.locked) b.setAttribute('aria-disabled', 'true');
      const pic = h('span', 'ws-thumb');
      pic.innerHTML = `<svg viewBox="${ITEM_VIEWBOX}" aria-hidden="true" focusable="false">${skinTileMarkup(content, e.id, state.cards.owned[e.id], tile.pic)}</svg>`;
      b.append(pic, h('span', 'ws-tile__name', tile.name));
      if (tile.lockedNote) b.append(h('span', 'ws-tile__lock', tile.lockedNote));
      if (tile.worn) b.append(h('span', 'ws-tile__on', '✓'));
      b.addEventListener('click', () => {
        if (tile.locked || tile.worn) return;
        act(model.setSkin(ctx.state(), e.id, tile.id), key);
      });
      li.append(b);
      grid.append(li);
    }
    wrap.append(grid, h('p', 'frame__muted cp-skins__note', S.artOnly));
    return wrap;
  }

  /** The Enhancements toggle and the loadout buttons of an owned card, with the open star chart. */
  function cardActions(state: GameState, e: CardEntry, body: HTMLElement): void {
    {
      const chart = model.chart(state, e.id);
      const hasChart = Boolean(chart && chart.stars.length > 0);
      const actions = h('div', 'cp-actions');
      const btn = (label: string, key: string, run: () => ModelResult, gold = false) => {
        const b = h('button', `button${gold ? '' : ' button--ghost'}`, label);
        b.type = 'button';
        b.dataset.key = key;
        b.addEventListener('click', () => act(run(), key));
        actions.append(b);
      };
      if (hasChart) {
        const b = h('button', 'button cp-enh-btn', COPY.enhance.title);
        b.type = 'button';
        b.dataset.key = 'enh-toggle';
        b.setAttribute('aria-expanded', String(enhanceOpen));
        b.setAttribute('aria-controls', 'cp-enhance');
        b.addEventListener('click', () => {
          enhanceOpen = !enhanceOpen;
          build('enh-toggle');
        });
        actions.append(b);
      }
      // a card already in the loadout has no add button; the slots are the Loadouts tab's
      if (e.job === 'fighting' && !e.role) {
        btn(COPY.cards.addToLoadout, 'add-to-loadout', () => model.addToLoadout(ctx.state(), e.id));
      }
      if (e.role) btn(COPY.cards.remove, 'remove', () => model.remove(ctx.state(), e.id));
      if (e.job !== 'fighting') actions.append(h('p', 'cp-upgrade__note', COPY.cards.workerHint));
      body.append(actions);
      if (hasChart && enhanceOpen && chart) body.append(enhanceBox(e.id, chart));
    }
  }

  function entryOf(id: string): CardEntry | undefined {
    return model.entries(ctx.state()).find((x) => x.id === id);
  }

  /**
   * Card enhancements (DESIGN.md §10b, 17; A8 A): a small star chart of the card's options over a
   * point budget bar. A lit star is chosen; clicking an open one chooses it; reset is free.
   */
  const pixelState = (st: StarView['state']): 'owned' | 'open' | 'locked' =>
    st === 'chosen' ? 'owned' : st === 'open' ? 'open' : 'locked';

  /** An option's name, with the card level that opens it under it while that is not reached. */
  function optionName(s: StarView): HTMLElement {
    const name = h('span', 'cp-option__name', s.name);
    if (s.levelText) name.append(h('span', 'cp-option__level', s.levelText));
    return name;
  }

  function enhanceBox(id: string, v: StarChartView): HTMLElement {
    const t = COPY.enhance;
    const box = h('section', `cp-enhance${v.unlocked ? '' : ' is-locked'}`);
    box.id = 'cp-enhance';
    box.setAttribute('aria-labelledby', 'cp-enhance-title');
    const head = h('div', 'cp-enhance__head');
    const title = h('h3', 'cp-upgrade__title', t.title);
    title.id = 'cp-enhance-title';
    head.append(title);
    if (v.unlocked) head.append(h('span', 'cp-enhance__points bi-num', v.pointsText));
    box.append(head);

    const choose = (optionId: string, key: string) => {
      const name = v.stars.find((s) => s.id === optionId)?.name ?? '';
      act(model.enhance(ctx.state(), id, optionId), key);
      if (!message) status.textContent = t.picked(name);
    };

    // the chart: the pixel sky of the equipped nodes style, with a button laid over each star
    const style = nodeStyle(ctx.content, ctx.state());
    const sky = v.stars.filter((s) => s.onChart);
    const chart = h('div', 'cp-chart');
    chart.style.aspectRatio = `${CHART.w} / ${CHART.h}`;
    chart.innerHTML = chartSky(
      style,
      sky.map((s) => ({ x: s.x, y: s.y, state: pixelState(s.state) })),
      sky.slice(1).map((_, i) => [i, i + 1] as const),
    );
    for (const s of sky) {
      const star = h('button', `cp-star is-${s.state}`);
      star.type = 'button';
      star.tabIndex = -1; // the list below is the keyboard way in
      star.setAttribute('aria-hidden', 'true');
      star.style.left = `${(s.x / CHART.w) * 100}%`;
      star.style.top = `${(s.y / CHART.h) * 100}%`;
      // not `disabled`: a disabled button gets no hover, and every star keeps its tooltip
      attachTooltip(star, () => tipTable(s.name, [[s.effect, s.costText]]));
      star.addEventListener('click', () => {
        if (s.state === 'open') choose(s.id, `enh-${s.id}`);
      });
      chart.append(star);
    }
    box.append(chart);

    if (!v.unlocked) {
      box.append(h('p', 'cp-enhance__locked', v.lockedText));
    } else {
      const meter = h('div', 'cp-budget');
      meter.setAttribute('role', 'meter');
      meter.setAttribute('aria-valuemin', '0');
      meter.setAttribute('aria-valuemax', String(v.budget));
      meter.setAttribute('aria-valuenow', String(v.spent));
      meter.setAttribute('aria-label', t.budgetLabel(v.spent, v.budget));
      for (const on of v.pips) meter.append(h('i', on ? 'is-on' : ''));
      box.append(meter);
    }

    // the key: every option as a row (the accessible way to choose)
    const list = h('ul', 'cp-options');
    for (const s of v.stars) {
      const li = h('li');
      const b = h('button', `cp-option is-${s.state}`);
      b.type = 'button';
      b.dataset.key = `enh-${s.id}`;
      b.setAttribute('aria-label', s.label);
      b.disabled = s.state !== 'open';
      const mark = h('span', `cp-option__star is-${s.state}`);
      mark.innerHTML = chartStar(style, pixelState(s.state));
      b.append(
        mark,
        optionName(s),
        h('span', 'cp-option__effect bi-num', s.effect),
        h('span', 'cp-option__cost bi-num', s.costText),
      );
      b.addEventListener('click', () => choose(s.id, `enh-${s.id}`));
      li.append(b);
      list.append(li);
    }
    box.append(list);

    if (v.unlocked) {
      const foot = h('div', 'cp-enhance__foot');
      foot.append(h('p', 'cp-upgrade__note', t.note));
      const reset = h('button', 'button button--ghost', t.reset);
      reset.type = 'button';
      reset.dataset.key = 'enh-reset';
      reset.disabled = !v.canReset;
      reset.addEventListener('click', () => {
        act(model.resetEnhancements(ctx.state(), id), 'enh-reset');
        if (!message) status.textContent = t.cleared;
      });
      foot.append(reset);
      box.append(foot);
    }
    return box;
  }

  // ---- the loadout picker: the cards a slot could take, under the slots of its job ----
  function picker(
    state: GameState,
    entries: CardEntry[],
    lo: JobLoadout,
    slot: number,
    slotName: (i: number) => string,
  ): HTMLElement {
    const box = h('section', 'cp-pick');
    box.setAttribute('aria-label', COPY.cards.pickFor(slotName(slot)));
    const head = h('div', 'cp-pick__head');
    const done = h('button', 'button button--ghost', COPY.cards.pickCancel);
    done.type = 'button';
    done.dataset.key = `pick-done-${lo.job}`;
    done.addEventListener('click', () => {
      pick = null;
      build(`slot-${lo.job}-${slot}`);
    });
    head.append(
      h('h4', 'cp-pick__title', COPY.cards.pickFor(slotName(slot))),
      h('span', 'cp-pick__hint', COPY.cards.pickHint),
      done,
    );
    box.append(head);
    const byId = new Map(entries.map((e) => [e.id, e]));
    const choices = slotChoices(entries, lo, slot);
    if (choices.length === 0) {
      box.append(h('p', 'cp-pick__hint', COPY.cards.pickNone));
      return box;
    }
    const list = h('ul', 'cp-pick__list');
    watchFit(list, { want: CARD_WANT.slot });
    for (const c of choices) {
      const e = byId.get(c.id);
      if (!e) continue;
      const li = h('li', 'cp-pick__item');
      const tag = c.current
        ? COPY.cards.pickCurrent
        : c.heirloomBlocked
          ? COPY.cards.pickHeirlooms
          : c.starterBlocked
            ? COPY.cards.pickStarters
            : !c.fits
              ? COPY.cards.pickOver(c.costAfter, lo.cap)
              : c.from !== null
                ? COPY.cards.pickSwap(slotName(c.from))
                : '';
      const b = h('button', 'cp-tile cp-pick__card');
      b.type = 'button';
      b.dataset.key = `pick-${lo.job}-${c.id}`;
      b.dataset['dragCard'] = c.id;
      const usable = c.fits && !c.current;
      b.setAttribute('aria-disabled', String(!usable));
      b.setAttribute(
        'aria-label',
        [e.name, COPY.cards.pickCost(c.cost), tag].filter(Boolean).join('. '),
      );
      if (c.current) b.setAttribute('aria-pressed', 'true');
      b.append(cardEl(e, state));
      b.addEventListener('click', () => {
        if (!usable) return;
        const key = `slot-${lo.job}-${slot}`;
        pick = null;
        act(model.place(ctx.state(), slot, c.id, mode), key);
      });
      const note = h('span', 'cp-pick__note bi-num', COPY.cards.pickCost(c.cost));
      li.append(b, note);
      if (tag) li.append(h('span', `cp-pick__tag${c.fits ? '' : ' is-over'}`, tag));
      if (!usable) li.classList.add('is-off');
      list.append(li);
    }
    box.append(list);
    return box;
  }

  // ---- loadouts ----
  /** One tab per mode: Dungeons, Raids, Arena, Training (DESIGN.md section 2, A loadout per mode). */
  function modeTabs(): HTMLElement {
    const bar = h('div', 'cp-tabs cp-tabs--modes');
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', COPY.cards.modes);
    for (const m of LOADOUT_MODES) {
      const b = h('button', 'cp-tab', COPY.cards.modeName[m]);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(m === mode));
      b.tabIndex = m === mode ? 0 : -1;
      b.dataset.key = `mode-${m}`;
      b.addEventListener('click', () => {
        if (m === mode) return;
        mode = m;
        pick = null;
        message = '';
        build(`mode-${m}`);
      });
      bar.append(b);
    }
    return bar;
  }

  /** Copy this mode's loadout, or paste the copied one here (cards that do not fit are left out). */
  function copyPasteRow(state: GameState): HTMLElement {
    const box = h('div', 'cp-clip');
    const t = COPY.cards.paste;
    const name = COPY.cards.modeName[mode];
    const copy = h('button', 'button button--ghost cp-clip__btn', t.copy);
    copy.type = 'button';
    copy.dataset.key = 'clip-copy';
    copy.setAttribute('aria-label', t.copyLabel(name));
    copy.addEventListener('click', () => {
      clipboard = { mode, slots: model.loadout(state, 'fighting', mode).slots.slice() };
      message = t.copied(name);
      build('clip-copy');
    });
    const paste = h('button', 'button button--ghost cp-clip__btn', t.pasteButton);
    paste.type = 'button';
    paste.dataset.key = 'clip-paste';
    const from = clipboard ? COPY.cards.modeName[clipboard.mode] : '';
    paste.setAttribute('aria-label', clipboard ? t.pasteLabel(from) : t.nothing);
    paste.title = clipboard ? t.pasteLabel(from) : t.nothing;
    // pasting a loadout onto its own mode would change nothing
    paste.disabled = !clipboard || clipboard.mode === mode;
    paste.addEventListener('click', () => {
      if (!clipboard) return;
      pick = null;
      act(model.paste(ctx.state(), mode, clipboard.slots), 'clip-paste');
    });
    box.append(copy, paste);
    return box;
  }

  /** The combos the four cards make and their team bonuses (DESIGN.md Abilities read at a glance and combine). */
  function synergyPanel(state: GameState): HTMLElement {
    const c = COPY.synergy;
    const view = synergyView(state, content, mode);
    const box = h('section', 'cp-synergy');
    box.dataset['synergy'] = '';
    box.append(h('h4', 'cp-synergy__title', c.title));
    const group = (
      title: string,
      items: { id: string; text: string; active: boolean }[],
      none: string,
    ): void => {
      const col = h('div', 'cp-synergy__col');
      col.append(h('h5', 'cp-synergy__sub', title));
      if (items.length === 0) col.append(h('p', 'cp-synergy__none', none));
      else {
        const ul = h('ul', 'cp-synergy__list');
        for (const it of items)
          ul.append(h('li', `cp-synergy__item${it.active ? ' is-active' : ''}`, it.text));
        col.append(ul);
      }
      box.append(col);
    };
    group(c.combosTitle, view.combos, c.none);
    group(c.bonusesTitle, view.bonuses, c.noBonus);
    return box;
  }

  function loadouts(state: GameState, entries: CardEntry[]): HTMLElement {
    const wrap = h('div', 'cp-loadouts');
    const head = h('div', 'cp-head');
    tabsInPage(head);
    if (head.childElementCount) wrap.append(head);
    const byId = new Map(entries.map((e) => [e.id, e]));
    // Only fighting has a loadout; logging and mining cards work on the Production page.
    for (const job of ['fighting'] as const) {
      const lo = model.loadout(state, job, mode);
      const { el, body } = frame(COPY.cards.modeLoadout[mode]);
      el.classList.add('cp-job');
      el.dataset['deal'] = '';
      el.dataset['mode'] = mode;
      body.append(modeTabs(), h('p', 'cp-mode-about', COPY.cards.modeAbout[mode]));
      const meter = h('div', 'cp-level');
      const row = h('div', 'cp-level__row');
      row.append(
        h('span', '', COPY.cards.loadoutCost),
        h('span', 'bi-num', COPY.cards.costValue(lo.cost, lo.cap)),
      );
      const track = h('div', 'cp-level__track');
      const fill = h('i');
      fill.style.width = `${Math.min(100, (lo.cost / Math.max(lo.cap, 1)) * 100)}%`;
      track.append(fill);
      track.setAttribute('role', 'meter');
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', String(lo.cap));
      track.setAttribute('aria-valuenow', String(lo.cost));
      track.setAttribute(
        'aria-label',
        `${COPY.cards.loadoutCost} ${COPY.cards.costValue(lo.cost, lo.cap)}`,
      );
      meter.append(row, track);
      meter.append(copyPasteRow(state));
      // how the limit grows (DESIGN.md §10 Loadout cost cap)
      meter.append(
        h(
          'p',
          'cp-cap-note',
          lo.nextRise ? COPY.cards.capGrows(lo.nextRise.by, lo.nextRise.level) : COPY.cards.capTop,
        ),
      );

      const slots = h('ol', 'cp-slots');
      watchFit(slots, {
        want: LOADOUT_SLOT_WANT,
        step: 0.5,
        max: () =>
          (((innerWidth(slots) - LOADOUT_GAP * (LOADOUT_SLOTS - 1)) / LOADOUT_SLOTS) * CARD_ART_W) /
          SLOT_PER_SCALE,
      });
      const picking = pick && pick.job === job ? pick.slot : null;
      const slotName = (i: number): string => COPY.cards.slotName(i);
      const syn = synergyView(state, content, mode);
      lo.slots.forEach((id, i) => {
        const row = i === 1 || i === 2 ? 'front' : 'back';
        const li = h('li', `cp-slot cp-slot--${row}${picking === i ? ' is-picking' : ''}`);
        li.dataset['slot'] = String(i);
        const label = slotName(i);
        const e = id ? byId.get(id) : undefined;
        // the slot's place in the formation, and the role of the card standing in it
        const labelEl = h(
          'span',
          'cp-slot__label',
          e?.combatRole ? `${label} · ${COPY.cards.combatRoles[e.combatRole]}` : label,
        );
        // Click a slot to fill or change it: the cards that fit show under the slots.
        const choose = (): void => {
          pick = picking === i ? null : { job, slot: i };
          build(`slot-${job}-${i}`);
        };
        if (e) {
          const open = h('button', 'cp-tile');
          open.type = 'button';
          open.dataset.key = `slot-${job}-${i}`;
          open.dataset['dragCard'] = e.id;
          open.setAttribute('aria-label', COPY.cards.changeCard(label, e.name));
          open.setAttribute('aria-pressed', String(picking === i));
          open.append(cardEl(e, state));
          open.addEventListener('click', choose);
          const buttons = h('div', 'cp-slot__buttons');
          const details = h('button', 'button button--ghost cp-slot__remove', COPY.cards.openCard);
          details.type = 'button';
          details.dataset.key = `open-${job}-${i}`;
          details.setAttribute('aria-label', `${COPY.cards.openCard}: ${e.name}`);
          details.addEventListener('click', () => {
            if (selected !== e.id) enhanceOpen = false;
            selected = e.id;
            pick = null;
            switchTab('collection');
            panel
              .querySelector<HTMLElement>(`[data-key="tile-${e.id}"]`)
              ?.focus({ preventScroll: true });
          });
          const rm = h('button', 'button button--ghost cp-slot__remove', COPY.cards.remove);
          rm.type = 'button';
          rm.dataset.key = `rm-${job}-${i}`;
          rm.setAttribute('aria-label', `${COPY.cards.remove}: ${e.name}`);
          rm.addEventListener('click', () =>
            act(model.removeAt(ctx.state(), i, mode), `slot-${job}-${i}`),
          );
          buttons.append(details, rm);
          // the label sits under the card: the card's crest covers the space above it
          const tagRow = tagChips(syn.tags.get(e.id) ?? []);
          li.append(open, labelEl, ...(tagRow ? [tagRow] : []), buttons);
        } else {
          const empty = h('button', 'cp-empty', COPY.cards.chooseCard);
          empty.type = 'button';
          empty.dataset.key = `slot-${job}-${i}`;
          empty.setAttribute(
            'aria-label',
            `${label}: ${COPY.cards.emptySlot}. ${COPY.cards.chooseCard}`,
          );
          empty.setAttribute('aria-pressed', String(picking === i));
          empty.addEventListener('click', choose);
          li.append(labelEl, empty);
        }
        slots.append(li);
      });
      body.append(meter, slots, synergyPanel(state));
      if (picking !== null) body.append(picker(state, entries, lo, picking, slotName));
      // Drag a card onto a slot (move, swap or replace), or out of the frame to empty its slot. The
      // game decides: a refused drop snaps back and shows the game's own reason.
      enableLoadoutDrag({
        root: el,
        check: (id, slot) => {
          const r = model.place(ctx.state(), slot, id, mode);
          return r.ok ? null : r.reason;
        },
        drop: (id, slot) => {
          pick = null;
          act(model.place(ctx.state(), slot, id, mode), `slot-${job}-${slot}`);
        },
        refuse: (reason) => act({ ok: false, reason }),
        dropOut: (id, slot) => {
          pick = null;
          act(model.removeAt(ctx.state(), slot, mode), `slot-${job}-${slot}`);
        },
      });
      wrap.append(el);
    }
    return wrap;
  }

  return {
    render() {
      const state = ctx.state();
      if (model.signature(state) !== last || panel.childElementCount === 0) build();
      else for (const t of ticks) t();
    },
    show(next, job) {
      switchTab(next, job);
    },
    opened(from) {
      // the Raids and Arena screens open this page on their own loadout
      const wanted = takeLoadoutRequest();
      if (wanted) {
        mode = wanted;
        tab = 'loadouts';
        pick = null;
        build(undefined, true);
      }
      // the grid's cards are dealt out of the pile, after the toolbar and the detail panel (motion E)
      const body = page.parentElement;
      if (!body) return;
      if (model.signature(ctx.state()) !== last) build(undefined, true);
      const limit = body.getBoundingClientRect().bottom;
      const tiles = [...page.querySelectorAll<HTMLElement>('.cp-grid .cp-cell, .cp-slots .cp-slot')]
        .filter((c) => c.getBoundingClientRect().top < limit)
        .slice(0, 16);
      const rect = from?.isConnected ? from.getBoundingClientRect() : null;
      const t = dealTokens();
      dealIn(tiles, {
        from: rect && rect.width > 0 ? rect : null,
        delay: dealDelay(2, t) + 60,
      });
    },
  };
}
