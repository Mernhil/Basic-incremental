import { cardStyle } from '../../../data';
import type { CosmeticSlot } from '../../../data';
import {
  cardDisplayName,
  collectModifiers,
  cosmeticLadder,
  equipCosmetic,
  resolveCard,
  unequipCosmetic,
  upgradeCosmetic,
  wardrobeItems,
  type GameState,
  type WardrobeItem,
} from '../../../game';
import { COPY } from '../copy';
import { frame, h } from '../shell/shell';
import { attachTooltip, hide as hideTip, tipTable } from '../shell/tooltip';
import { playUpgradeMoment } from '../stage/tierUp';
import { applyScopedGlobalTheme } from '../theme/apply';
import { createCard } from '../ui/card';
import { cosmeticSwatch } from '../ui/cosmeticSwatch';
import { skinStyle } from '../ui/skins';
import { wardrobeSkinCss } from './wardrobeSkin';
import { cardFaceProps } from './loadoutCards';
import type { PageContext } from './production';
import {
  buffBreakdown,
  defaultPreview,
  isCardSlot,
  itemDetail,
  INVENTORY_FILTERS,
  comingSlots,
  inventoryTiles,
  itemTiles,
  type InventoryFilter,
  previewChoices,
  setViews,
  slotViews,
  tryOnLoadout,
  upgradeMetal,
  upgradeToast,
  type ItemDetail,
  type SlotView,
} from './wardrobeModel';
import { fitCard } from '../ui/pixelFit';
import { keepScroll } from '../ui/keepScroll';
import { dealDelay, dealIn, dealTokens } from '../table/motion';
import { createWeaponSkinsTab } from './weaponSkinsTab';
import './wardrobe.css';

/**
 * Wardrobe page (DESIGN.md §8; UI_RULES.md §2, "Shell look" and the Wardrobe screen pick): the
 * Mannequin panel holds the preview card at 2x wearing the selection, the slots on its two sides
 * as plates (three on the left, three on the right, the four interface styles under them), and the
 * selected slot's items as a row of tiles below; the selected item's panel sits beside it (owned
 * buff, set count, upgrade ladder and cost, Upgrade and Equip). All rules come from game.
 */

export interface WardrobeContext extends PageContext {
  sound?: (id: string) => void;
  /** Re-applies the global theme after the loadout changed. */
  onLoadoutChange?: () => void;
}

/** The slots drawn as plates around the card, left and right; the rest are interface styles. */
const LEFT: readonly CosmeticSlot[] = ['border', 'finish', 'tick'];
const RIGHT: readonly CosmeticSlot[] = ['number', 'table', 'cursor'];
const t = COPY.wardrobe;

export function createWardrobePage(
  page: HTMLElement,
  ctx: WardrobeContext,
): { render(): void; opened(from: HTMLElement | null): void } {
  const { content } = ctx;
  let slot: CosmeticSlot = 'border';
  let selected: string | null = null;
  let previewCard: string | null = null;
  let last = '';
  let message = '';

  page.querySelector<HTMLElement>('.shell-page__title')?.classList.add('sr-only');
  const wrap = h('div', 'wd');
  const status = h('p', 'wd-status');
  status.setAttribute('role', 'status');
  // The inventory (UI_RULES §2 Wardrobe, the user's pick 1e): one row of filter chips over one
  // grid of everything; "Weapon skins" is a chip like the others and shows the skin picker.
  const tabs = h('div', 'wd-chips');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', t.filters);
  const skinsRoot = h('div', 'ws');
  const skinsTab = createWeaponSkinsTab(skinsRoot, ctx, tabs);
  let filter: InventoryFilter = 'all';
  const chipButtons = new Map<InventoryFilter, HTMLElement>();
  function showFilter(next: InventoryFilter): void {
    filter = next;
    for (const [k, b] of chipButtons) b.setAttribute('aria-pressed', String(k === filter));
    const skins = filter === 'skins';
    wrap.hidden = skins;
    skinsRoot.hidden = !skins;
    if (skins) skinsTab.reveal();
    else build(undefined, true);
    chipButtons.get(filter)?.focus({ preventScroll: true });
  }
  for (const id of INVENTORY_FILTERS) {
    // the vault (data/vault.ts) holds back the interface styles: no chip for them
    if (id === 'interface' && content.uiLooksVaulted) continue;
    // the Legacy Gate's skins tab leaves the screen while Glamour is paused
    if (id === 'skins' && !content.features.glamour) continue;
    const b = h('button', 'cp-chip wd-chip', t.inventoryFilters[id]);
    b.type = 'button';
    b.dataset.key = `filter-${id}`;
    b.setAttribute('aria-pressed', String(id === filter));
    b.addEventListener('click', () => showFilter(id));
    chipButtons.set(id, b);
    tabs.append(b);
  }
  skinsRoot.hidden = true;
  skinsRoot.dataset['deal'] = '';
  tabs.dataset['deal'] = '';
  wrap.classList.add('wd--inv');
  page.append(wrap, status, skinsRoot);
  // the equipped Wardrobe style draws the plates, tiles and ladder (wardrobeSkin.ts)
  const skinSheet = document.createElement('style');
  document.head.append(skinSheet);
  let skin = '';
  function applySkin(): void {
    const style = skinStyle('wardrobe');
    if (style === skin) return;
    skin = style;
    skinSheet.textContent = wardrobeSkinCss(style);
    wrap.dataset['skin'] = style;
  }

  const materials = [
    ...new Set(Object.values(content.cosmeticRules.materials).map((m) => m.resource)),
  ];
  const signature = (s: GameState): string =>
    JSON.stringify([
      s.cosmetics,
      Object.entries(s.cards.owned).map(([id, c]) => [id, c.tier, c.stars]),
      materials.map((r) => s.resources[r]?.toString() ?? '0'),
    ]);

  /** Rebuilds the view; the scroll stays where it was unless the player went somewhere new. */
  function build(focusKey?: string, reset = false): void {
    keepScroll(wrap, () => buildNow(focusKey), { reset });
  }
  function buildNow(focusKey?: string): void {
    hideTip();
    applySkin();
    const state = ctx.state();
    last = signature(state);
    const mods = collectModifiers(state, content);
    const items = wardrobeItems(state, content, mods);
    const choices = previewChoices(state, content);
    if (!previewCard || !choices.some((c) => c.id === previewCard)) {
      previewCard = defaultPreview(state, content);
    }
    const resolved = previewCard ? resolvedFor(state, previewCard) : null;
    const slots = slotViews(state, content, previewCard, resolved);
    // The selected item names its slot; with nothing chosen it is what the slot wears.
    const known = (id: string | null): boolean =>
      id !== null && items.some((i) => i.cosmetic.id === id);
    if (!known(selected)) selected = slots.find((s) => s.slot === slot)?.itemId ?? null;
    const item = items.find((i) => i.cosmetic.id === selected) ?? null;
    if (item) slot = item.cosmetic.slot;

    // Left: everything, filtered. Right: the selected item, then the card wearing it.
    const main = inventory(items);
    const side = h('div', 'wd-side');
    side.dataset['deal'] = '';
    // The item with its Equip and Upgrade buttons leads, so they are on screen at once.
    if (item) {
      side.append(
        detailPanel(
          itemDetail(item, state, content, cosmeticLadder(content, item.cosmetic), previewCard),
          item,
          mods,
        ),
      );
    }
    side.append(mannequin(state, slots, item));
    wrap.replaceChildren(main, side);
    status.textContent = message;
    if (focusKey)
      wrap.querySelector<HTMLElement>(`[data-key="${focusKey}"]`)?.focus({ preventScroll: true });
  }

  function resolvedFor(state: GameState, cardId: string) {
    const card = content.cardById.get(cardId);
    const owned = state.cards.owned[cardId];
    if (!card || !owned) return null;
    return resolveCard(content, state.cosmetics.loadout, {
      id: cardId,
      rank: { tier: owned.tier, stars: owned.stars },
      rarity: cardStyle(card),
    });
  }

  // ---- mannequin -------------------------------------------------------------------------------
  function mannequin(state: GameState, slots: SlotView[], item: WardrobeItem | null): HTMLElement {
    const { el, body } = frame(t.mannequin);
    el.classList.add('wd-mannequin');
    // the tab bar and the preview picker take the title row
    const title = el.querySelector<HTMLElement>('.frame__title')!;
    el.removeAttribute('aria-labelledby');
    el.setAttribute('aria-label', t.mannequin);

    // preview card picker
    const choices = previewChoices(state, content);
    const pick = h('label', 'wd-pick');
    pick.append(h('span', '', t.previewOn));
    const select = h('select', 'cp-select');
    select.dataset.key = 'preview';
    for (const c of choices) {
      const o = h('option', '', c.label);
      o.value = c.id;
      o.selected = c.id === previewCard;
      select.append(o);
    }
    select.disabled = choices.length === 0;
    select.addEventListener('change', () => {
      previewCard = select.value;
      // the new card's own item of this slot is selected, so it is not shown as a try-on
      selected = null;
      message = '';
      build('preview');
    });
    pick.append(select);
    title.replaceChildren(h('span', 'px-display wd-preview__title', t.preview), pick);

    // the stage: global slots of the try-on loadout apply only here
    const trying =
      item && !isEquippedHere(item) && item.cosmetic.id === selected ? item.cosmetic : null;
    const loadout = tryOnLoadout(state, content, trying?.id ?? null, previewCard);
    const stage = h('div', 'wd-stage');
    applyScopedGlobalTheme(content, loadout, stage);

    const left = h('ul', 'wd-slots wd-slots--left');
    const right = h('ul', 'wd-slots wd-slots--right');
    const ui = h('ul', 'wd-slots wd-slots--ui');
    ui.setAttribute('aria-label', t.interfaceStyle);
    for (const s of slots) {
      if (LEFT.includes(s.slot)) left.append(slotButton(s));
      else if (RIGHT.includes(s.slot)) right.append(slotButton(s));
      else ui.append(slotButton(s, true));
    }

    const centre = h('div', 'wd-centre');
    fitCard(centre, {
      want: 264,
      // the card stands alone in the side column (the slot plates are gone from the inventory)
      max: () => (stage.clientWidth > 0 ? Math.max(132, stage.clientWidth - 40) : 1e6),
    });
    const props = previewCard ? cardFaceProps(content, state, previewCard) : null;
    if (props && previewCard) {
      const card = content.cardById.get(previewCard)!;
      const view = createCard({
        ...props,
        theme: resolveCard(content, loadout, {
          id: previewCard,
          rank: props.rank,
          rarity: cardStyle(card),
        }),
      });
      const fit = h('div', 'wd-card');
      fit.append(view.el);
      centre.append(fit);
    } else {
      centre.append(h('p', 'frame__muted wd-nocard', t.noCards));
    }

    const leftCol = h('div', 'wd-col wd-col--left');
    leftCol.append(left);
    const rightCol = h('div', 'wd-col wd-col--right');
    rightCol.append(right);
    if (ui.childElementCount) rightCol.append(h('p', 'wd-col__head', t.interfaceStyle), ui);
    const tools = h('div', 'wd-tools');
    if (trying) {
      const note = h('div', 'wd-trying');
      note.append(h('strong', '', t.trying(trying.name)), h('span', '', t.tryingNote));
      const stop = h('button', 'button button--ghost', t.clearTry);
      stop.type = 'button';
      stop.dataset.key = 'stop-try';
      stop.addEventListener('click', () => {
        selected = slots.find((s) => s.slot === trying.slot)?.itemId ?? null;
        build('stop-try');
      });
      note.append(stop);
      tools.append(note);
    }
    leftCol.append(tools);
    stage.append(leftCol, centre, rightCol);
    body.append(stage);
    return el;
  }
  function setChips(state: GameState): HTMLElement {
    const sets = h('ul', 'wd-sets');
    sets.setAttribute('aria-label', t.sets);
    const mods = collectModifiers(state, content);
    for (const s of setViews(state, content)) {
      const li = h('li');
      const chip = h('button', `wd-set${s.complete ? ' is-complete' : ''}`);
      chip.type = 'button';
      chip.append(h('span', '', s.name), h('b', 'bi-num', s.count));
      chip.setAttribute('aria-label', `${s.name}, ${s.count}`);
      attachTooltip(chip, () => {
        const rows: Array<[string, string]> = s.bonus.map((b) => [t.setOf(s.name), b]);
        const box = tipTable(
          t.setTitle(s.name, s.count),
          rows,
          s.bonus.length === 0
            ? undefined
            : [s.complete ? t.setComplete : t.setIncomplete, s.complete ? '✓' : s.count],
        );
        if (s.bonus.length === 0) box.append(h('p', '', t.setNoBonus));
        if (s.missing.length > 0) box.append(h('p', '', t.setMissing(s.missing.join(', '))));
        // what the bonus adds to, with every cosmetic bonus to that stat
        for (const stat of new Set(content.setById.get(s.id)?.modifiers.map((m) => m.stat) ?? [])) {
          const b = buffBreakdown(content, mods, stat);
          if (b.rows.length) box.append(tipTable(b.title, b.rows, b.total));
        }
        return box;
      });
      li.append(chip);
      sets.append(li);
    }
    return sets;
  }

  function isEquippedHere(item: WardrobeItem): boolean {
    const s = item.cosmetic.slot;
    if (isCardSlot(s) && previewCard) {
      // what the preview card has chosen (worn, or blocked by its rank) counts as equipped here
      const r = resolvedFor(ctx.state(), previewCard)?.slots[s];
      return (r?.blocked ?? r?.cosmetic)?.id === item.cosmetic.id;
    }
    return item.equippedGlobally;
  }

  function slotButton(s: SlotView, compact = false): HTMLElement {
    const li = h('li');
    if (s.itemId === null) {
      // a slot with no items yet: a plate that says it is coming (nothing to pick)
      const soon = h('div', 'wd-slot wd-slot--coming');
      soon.dataset.key = `slot-${s.slot}`;
      soon.setAttribute('aria-label', t.comingSlot(s.label));
      const text = h('span', 'wd-slot__text');
      text.append(h('span', 'wd-slot__label', s.label), h('span', 'wd-slot__name', t.coming));
      soon.append(text);
      li.append(soon);
      return li;
    }
    const on = slot === s.slot;
    const b = h('button', `wd-slot${on ? ' is-on' : ''}${compact ? ' wd-slot--mini' : ''}`);
    b.type = 'button';
    b.dataset.key = `slot-${s.slot}`;
    b.dataset.rarity = s.rarity;
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', t.slotLabel(s.label, s.name, s.level));
    const sw = cosmeticSwatch(content, s.itemId, s.level);
    sw.style.setProperty('--cs', '38px');
    sw.style.setProperty('--cs-scale', '0.19');
    if (compact) {
      sw.style.setProperty('--cs', '28px');
      sw.style.setProperty('--cs-scale', '0.14');
      // an interface style is a swatch on a small plate; its name is in the label and the tip
      b.title = `${s.label}: ${s.name}`;
      b.append(sw);
      b.addEventListener('click', () => {
        slot = s.slot;
        selected = s.itemId;
        message = '';
        build(`slot-${s.slot}`);
      });
      li.append(b);
      return li;
    }
    const text = h('span', 'wd-slot__text');
    text.append(h('span', 'wd-slot__label', s.label), h('span', 'wd-slot__name', s.name));
    if (s.perCard) text.append(h('span', 'wd-slot__tag', t.onThisCard));
    if (s.blocked) {
      text.append(h('span', 'wd-slot__warn', s.blocked));
      b.title = s.blocked;
    }
    b.append(sw, text, h('span', 'wd-slot__lv bi-num', `L${s.level}`));
    b.addEventListener('click', () => {
      slot = s.slot;
      selected = s.itemId;
      message = '';
      build(`slot-${s.slot}`);
    });
    li.append(b);
    return li;
  }

  // ---- item row --------------------------------------------------------------------------------
  /** The inventory: the filter chips, then one grid of every item the filter lets through. */
  function inventory(items: WardrobeItem[]): HTMLElement {
    // no frame: the chips and the tiles sit on the table (UI_RULES.md §2, "The Wardrobe view")
    const box = h('div', 'wd-inventory');
    const body = box;
    body.append(h('h2', 'sr-only', t.inventory));
    const tiles = inventoryTiles(itemTiles(items, content, 'all', previewCard), filter);
    const owned = tiles.filter((i) => i.owned).length;
    const el = h('section', 'wd-items');
    el.dataset['deal'] = '';
    const head = h('div', 'wd-items__head');
    const heading = h('h3', 'px-display wd-items__title', t.inventoryFilters[filter]);
    heading.id = 'wd-items-title';
    head.append(heading, h('span', 'wd-items__count', t.ownedOf(owned, tiles.length)));

    const list = h('ul', 'wd-grid');
    list.setAttribute('aria-labelledby', heading.id);
    // slots with no items yet are categories waiting for a batch: say so instead of an empty grid
    const waiting = comingSlots(content, filter);
    if (tiles.length === 0 && waiting.length === 0) {
      el.append(h('p', 'frame__muted', t.inventoryEmpty));
    }
    for (const tile of tiles) {
      const li = h('li');
      const b = h(
        'button',
        `wd-tile${tile.owned ? '' : ' is-locked'}${tile.maxed ? ' is-maxed' : ''}${
          tile.id === selected ? ' is-on' : ''
        }`,
      );
      b.type = 'button';
      b.dataset.key = `tile-${tile.id}`;
      b.dataset.rarity = tile.rarity;
      b.setAttribute('aria-pressed', String(tile.id === selected));
      b.setAttribute('aria-label', tile.aria);
      const sw = cosmeticSwatch(content, tile.id, Math.max(1, tile.level));
      sw.style.setProperty('--cs', '56px');
      sw.style.setProperty('--cs-scale', '0.26');
      b.append(sw);
      b.append(h('span', 'wd-tile__name', tile.name));
      b.append(h('span', 'wd-tile__slot', tile.slotLabel));
      b.append(h('span', 'wd-tile__meta bi-num', tile.levelText));
      if (tile.equipped) b.append(h('span', 'wd-tile__on', '✓'));
      if (tile.copies > 0 && !tile.maxed)
        b.append(h('span', 'wd-tile__copies bi-num', `+${tile.copies}`));
      if (tile.upgradable) b.append(h('span', 'wd-tile__up', '▲'));
      b.addEventListener('click', () => {
        selected = tile.id;
        slot = tile.slot;
        message = '';
        build(`tile-${tile.id}`);
      });
      li.append(b);
      list.append(li);
    }
    el.append(head, list);
    if (waiting.length > 0) {
      const soon = h('ul', 'wd-coming');
      soon.dataset.key = 'coming';
      for (const s of waiting) {
        const li = h('li', 'wd-coming__row');
        li.append(h('strong', '', t.slots[s]), h('span', '', t.comingNote(s)));
        soon.append(li);
      }
      el.append(soon);
    }
    body.append(tabs, el);
    return box;
  }

  // ---- selected item ---------------------------------------------------------------------------
  function detailPanel(
    d: ItemDetail,
    item: WardrobeItem,
    mods: ReturnType<typeof collectModifiers>,
  ) {
    const { el, body } = frame(d.tile.name, d.subtitle);
    el.classList.add('wd-detail');
    el.dataset.rarity = d.tile.rarity;

    // the large preview, at a whole pixel scale for the card slots (--card-k from fitCard)
    const view = h('div', 'wd-view');
    view.setAttribute('role', 'img');
    view.setAttribute('aria-label', t.previewOfItem(d.tile.name));
    fitCard(view, { want: 132 });
    const sw = cosmeticSwatch(content, d.tile.id, Math.max(1, d.tile.level));
    if (isCardSlot(item.cosmetic.slot) && ['border', 'finish'].includes(item.cosmetic.slot)) {
      sw.classList.add('wd-view__card');
    } else {
      sw.style.setProperty('--cs', '150px');
    }
    view.append(sw);
    body.append(view);

    // upgrade ladder: rungs done / next / off, the next step named
    const ladderRow = h('div', 'wd-ladderrow');
    const ladder = h('ol', 'wd-ladder');
    ladder.setAttribute('aria-label', t.levels);
    ladder.style.setProperty('--n', String(d.ladder.length));
    for (const r of d.ladder) {
      const li = h('li', `wd-rung is-${r.state} wd-rung--${r.step}`);
      li.append(h('span', 'wd-rung__lv bi-num', String(r.level)), h('span', 'sr-only', r.name));
      li.title = r.name;
      li.setAttribute('aria-label', `${r.level}: ${r.name}${r.state === 'done' ? ', ✓' : ''}`);
      ladder.append(li);
    }
    ladderRow.append(ladder);
    if (d.nextStep) ladderRow.append(h('span', 'wd-ladderrow__next', t.nextStepLine(d.nextStep)));
    body.append(ladderRow);

    // lines: owned buff (with the breakdown of all cosmetic bonuses), set, copies, source, cost
    const lines = h('dl', 'wd-lines');
    const line = (label: string, value: string | HTMLElement, cls = ''): HTMLElement => {
      const row = h('div', `wd-line ${cls}`.trim());
      const dd = h('dd');
      dd.append(value);
      row.append(h('dt', '', label), dd);
      lines.append(row);
      return row;
    };
    if (d.buffs.length) {
      const row = line(
        t.ownedBuff,
        h('b', 'bi-num', d.buffs.join(', ')),
        `wd-line--buff${d.buffActive ? ' is-on' : ''}`,
      );
      row.tabIndex = 0;
      row.title = d.buffActive ? t.buffActive : t.buffInactive;
      attachTooltip(row, () => {
        const box = h('div');
        for (const stat of new Set(item.ownedModifiers.map((m) => m.stat))) {
          const b = buffBreakdown(content, mods, stat);
          box.append(tipTable(b.title, b.rows, b.total));
        }
        return box;
      });
    }
    if (d.set) line(t.setOf(d.set.name), t.wornOf(d.set.count), 'wd-line--set');
    if (d.tile.owned && d.tile.copies > 0) line(t.copiesLabel, String(d.tile.copies));
    line(t.sourceLabel, d.source);
    if (d.upgrade) {
      const row = line(t.nextLevelLine, d.upgrade.price, 'wd-line--cost');
      if (d.upgrade.missing.length) {
        row.classList.add('is-short');
        row.append(h('p', 'wd-line__missing', t.missingPrice(d.upgrade.missing.join(', '))));
      }
    }
    body.append(lines);
    if (d.wear) {
      body.append(
        h(
          'p',
          `wd-wear${d.wear.met ? ' is-met' : ''}`,
          `${d.wear.text}. ${d.wear.met ? t.wearMet : t.wearUnmet}`,
        ),
      );
    }
    if (d.exclusive) body.append(h('p', 'wd-wear', d.exclusive));
    if (!d.upgrade && d.maxedNote) body.append(h('p', 'wd-maxed', d.maxedNote));

    // actions: Upgrade, then Equip
    const actions = h('div', 'wd-actions');
    const up = h('button', 'button wd-upgrade', t.upgrade);
    up.type = 'button';
    up.dataset.key = 'upgrade';
    up.disabled = !d.upgrade?.ready;
    up.addEventListener('click', () => upgrade(d.tile.id));
    actions.append(up);
    const btn = (
      label: string,
      key: string,
      run: () => void,
      opts: { disabled?: boolean; quiet?: boolean } = {},
    ): HTMLElement => {
      const b = h('button', `button${opts.quiet ? ' button--ghost' : ''}`, label);
      b.type = 'button';
      b.dataset.key = key;
      b.disabled = opts.disabled ?? false;
      b.addEventListener('click', run);
      actions.append(b);
      return b;
    };
    const slotId = item.cosmetic.slot;
    const previewDef = previewCard ? content.cardById.get(previewCard) : undefined;
    const cardName = previewDef ? cardDisplayName(content, previewDef) : '';
    if (d.equip.global === 'equip') {
      btn(isCardSlot(slotId) ? t.equipAll : t.equip, 'equip', () =>
        equipResult(equipCosmetic(ctx.state(), content, item.cosmetic.id), 'equip'),
      );
    } else if (d.equip.global === 'equipped' && !item.cosmetic.starter) {
      btn(t.unequip, 'unequip', () =>
        changed(unequipCosmetic(ctx.state(), content, slotId), 'unequip'),
      );
    } else if (d.equip.global === 'starter') {
      btn(t.starterBack, 'equip', () =>
        changed(unequipCosmetic(ctx.state(), content, slotId), 'equip'),
      );
    } else if (d.equip.global === 'equipped') {
      btn(t.isEquipped, 'equip', () => undefined, { disabled: true });
    } else {
      btn(t.equip, 'equip', () => undefined, { disabled: true });
    }
    if (d.equip.card === 'equip' && previewCard) {
      const card = previewCard;
      const b = btn(
        t.equipCard(cardName),
        'equip-card',
        () =>
          equipResult(equipCosmetic(ctx.state(), content, item.cosmetic.id, card), 'equip-card'),
        { quiet: true },
      );
      b.classList.add('wd-actions__wide');
    } else if (d.equip.card === 'equipped' && previewCard) {
      const card = previewCard;
      const b = btn(
        t.unequipCard(cardName),
        'equip-card',
        () => changed(unequipCosmetic(ctx.state(), content, slotId, card), 'equip-card'),
        { quiet: true },
      );
      b.classList.add('wd-actions__wide');
    }
    body.append(actions);
    if (d.equip.note) body.append(h('p', 'frame__muted', d.equip.note));
    // no sets while the UI looks are vaulted (every set holds a table piece)
    if (!content.uiLooksVaulted) body.append(h('h3', 'wd-h', t.sets), setChips(ctx.state()));
    return el;
  }

  // ---- actions ---------------------------------------------------------------------------------
  function changed(next: GameState, key: string): void {
    message = '';
    ctx.apply(next);
    ctx.onLoadoutChange?.();
    build(key);
  }

  function equipResult(r: ReturnType<typeof equipCosmetic>, key: string): void {
    if (r.ok) changed(r.state, key);
    else {
      message = r.message ?? t.notOwnedNote;
      status.textContent = message;
    }
  }

  function upgrade(id: string): void {
    const r = upgradeCosmetic(ctx.state(), content, id);
    if (!r.ok) return;
    const name = content.cosmeticById.get(id)?.name ?? id;
    changed(r.state, 'upgrade');
    const { title, detail } = upgradeToast(name, r.level, r.step, r.maxed);
    playUpgradeMoment(
      { title, detail, metal: upgradeMetal(r.step, r.maxed), big: r.maxed },
      ctx.sound,
    );
  }

  return {
    opened(from) {
      // the grid's tiles are dealt out of the pile after the chips and the item panel (motion E)
      const body = page.parentElement;
      if (!body || filter === 'skins') return;
      if (signature(ctx.state()) !== last) build(undefined, true);
      const limit = body.getBoundingClientRect().bottom;
      const tiles = [...wrap.querySelectorAll<HTMLElement>('.wd-grid > li')]
        .filter((c) => c.getBoundingClientRect().top < limit)
        .slice(0, 16);
      const rect = from?.isConnected ? from.getBoundingClientRect() : null;
      dealIn(tiles, {
        from: rect && rect.width > 0 ? rect : null,
        delay: dealDelay(2, dealTokens()) + 60,
      });
    },
    render() {
      if (filter === 'skins') {
        skinsTab.render();
        return;
      }
      const state = ctx.state();
      if (signature(state) !== last || wrap.childElementCount === 0) {
        const active = (document.activeElement as HTMLElement | null)?.dataset?.key;
        build(wrap.contains(document.activeElement) ? active : undefined);
      }
    },
  };
}
