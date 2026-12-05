import type { Content } from '../../../data';
import type { GameState } from '../../../game';
import { COPY } from '../copy';
import type { CardEntry, StatChange, WeaponDetail, WeaponView } from '../pages/cardsModel';
import { h } from '../shell/shell';
import { keepAncestorScroll } from './keepScroll';
import { setStarText } from './stars';
import { costMarkup } from './costMarkup';
import { movesView, type MovesView } from '../pages/movesModel';
import { attackEntries } from '../pages/weaponDetailModel';
import { tagChips } from './effectTags';
import { tagViews } from '../pages/synergyModel';
import {
  chipRow,
  nextLevelPlaque,
  powerPlaque,
  skillRow,
  statGraph,
  statPlaques,
  type GraphMode,
  type StatGraph,
} from './weaponStats';
import './weaponPanel.css';

/**
 * The weapon panel (DESIGN.md §5, §11; review gate set 3, option D "On the weapon"): the main
 * card's level, XP, stars and next tier-up, drawn on the weapon itself. One component, two homes:
 *
 * - `drawer`: the dungeon drawer. The weapon sits in an XP ring with the level on a hex badge,
 *   the stars as pips along the ring's open end and the tier on a plate under it; the star line
 *   and the tier-up tag with its price sit beside it.
 * - `card`: the Cards detail (UI rework 2.2). A large level badge lies on the card at 2x
 *   (`overlay`, put inside the card's host) and `el` is a column of pixel tiles to go beside it:
 *   the tier with its star pips and star bar, the card XP with its bar, the tier-up price list
 *   (missing amounts in red) and, under it, the tier-up button (dark, with the reason, when it
 *   cannot be taken).
 *
 * All numbers come from the entry's `WeaponView`; this file only draws them and forwards the two
 * buttons (add star, tier up) to `act`.
 */

export interface WeaponPanelOptions {
  variant: 'drawer' | 'card';
  content: Content;
  state: () => GameState;
  /** Takes the star-up or the tier-up (the page runs the game action and re-renders). */
  act: (kind: 'star' | 'dust' | 'skill') => void;
}

export interface WeaponPanel {
  /** The panel (drawer: stage and side; card: the column of tiles, to go beside the card). */
  el: HTMLElement;
  /** Card variant: the level badge to put on the card's host. Null in the drawer. */
  overlay: HTMLElement | null;
  /** Re-reads the entry. Cheap every tick: the buttons and the price tag only rebuild on change. */
  update(entry: CardEntry): void;
}

const NS = 'http://www.w3.org/2000/svg';
/** The ring: a 270-degree arc (open at the bottom) in a 270 x 262 stage. */
const RING = { w: 270, h: 262, cx: 135, cy: 124, r: 112, from: 135, sweep: 270 } as const;
const STAR_PATH = 'M0 -9 L2.6 -3 L9 -2.6 L4 1.6 L5.6 8 L0 4.5 L-5.6 8 L-4 1.6 L-9 -2.6 L-2.6 -3z';
const STARS = 6;
/** The item sprite is 100 x 120 art pixels (a 200 x 240 box); the drawer shows it at 1x. */
const ITEM_BOX = '0 0 200 240';

let uid = 0;

const point = (angle: number, r: number): [number, number] => [
  RING.cx + r * Math.cos((angle * Math.PI) / 180),
  RING.cy + r * Math.sin((angle * Math.PI) / 180),
];

function arc(from: number, to: number): string {
  const [x1, y1] = point(from, RING.r);
  const [x2, y2] = point(to, RING.r);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${RING.r} ${RING.r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

export function createWeaponPanel(opts: WeaponPanelOptions): WeaponPanel {
  const { variant } = opts;
  const id = `wp${++uid}`;
  const root = h('div', `wp wp--${variant}`);

  // ---- the side: star line, add star, tier-up tag ----
  const side = h('div', 'wp-side');
  const starLine = h('p', 'wp-stars bi-num');
  starLine.tabIndex = -1; // where focus lands when the button it was on goes away (a star was taken)
  const starMain = h('b');
  const starImpact = h('span');
  starLine.append(starMain, starImpact);
  const starHost = h('div', 'wp-starbtn');
  const tagHost = h('div', 'wp-taghost');
  side.append(starLine, starHost, tagHost);
  // drawer: the level line leads the side; card: it replaces the Card XP tile's bar (below)

  // ---- the level line: level, its cap and the XP still missing (both homes) ----
  const lvBox = h('div', 'wp-lv');
  const lvLine = h('b', 'wp-lv__line bi-num');
  const lvBar = h('div', 'wp-lv__bar');
  const lvFill = h('i');
  lvBar.append(lvFill);
  lvBar.setAttribute('aria-hidden', 'true');
  const lvXp = h('span', 'wp-lv__xp bi-num');
  lvBox.append(lvLine, lvBar, lvXp);

  // ---- the detail: stats, what it does, what comes next (read-only) ----
  // the stats sit beside the weapon (in the side); what it does and what comes next below it
  const statsEl = h('div', 'wp-detail wp-detail--stats');
  const restEl = h('div', 'wp-detail wp-detail--rest');
  /** The power plaque and the stat graph: beside the ring in the dungeon, on top of the stats in Cards. */
  const topEl = h('div', 'wst-top');
  let detailSig = '';
  let detailData: WeaponDetail | null = null;
  let movesData: MovesView | null = null;
  let weaponData: WeaponView | null = null;
  function section(title: string, ...body: HTMLElement[]): HTMLElement {
    const sec = h('section', 'wp-sec');
    sec.append(h('h4', 'wp-sec__title', title), ...body);
    return sec;
  }
  /** The skill's Core price and its Open button (the one thing the panel lets you spend on). */
  function unlockBox(unlock: NonNullable<MovesView['unlock']>): HTMLElement {
    const box = h('div', 'wp-unlock');
    const price = h('span', 'wp-unlock__price');
    price.innerHTML = costMarkup(opts.content, opts.state(), unlock.cost, () => !unlock.affordable);
    const b = h('button', 'button wp-add wp-unlock__open', COPY.moves.open);
    b.type = 'button';
    b.dataset.key = 'wp-skill';
    b.setAttribute('aria-label', COPY.moves.openFor);
    if (!unlock.affordable) {
      b.setAttribute('aria-disabled', 'true');
      b.title = COPY.moves.short;
    }
    b.addEventListener('click', () => {
      if (b.getAttribute('aria-disabled') !== 'true') opts.act('skill');
    });
    box.append(b, price);
    return box;
  }
  let graph: StatGraph | null = null;
  let graphMode: GraphMode = 'level';
  /** The after-shape follows the upgrade under the pointer (next level by default). */
  root.addEventListener('pointerover', (ev) => {
    const t = ev.target as Element;
    const mode: GraphMode | null = t.closest('.wst-next, .wp-unlock')
      ? 'level'
      : t.closest('.wp-starbtn, .wp-stars, .wp-tile--tier')
        ? 'star'
        : null;
    if (mode && mode !== graphMode) {
      graphMode = mode;
      graph?.show(mode);
    }
  });
  root.addEventListener('pointerleave', () => {
    graphMode = 'level';
    graph?.show('level');
  });

  /** Draws the stat side and the skills; only on change. */
  function renderDetail(): void {
    const d = detailData;
    const w = weaponData;
    const sig = JSON.stringify([d, movesData, w?.tierName, w?.level, w?.xpNow, w?.atCap]);
    if (sig === detailSig) return;
    detailSig = sig;
    const keep = restEl.contains(document.activeElement);
    statsEl.replaceChildren();
    topEl.replaceChildren();
    restEl.replaceChildren();
    statsEl.hidden = !d;
    topEl.hidden = !d;
    restEl.hidden = !d;
    graph = null;
    if (!d || !w) return;
    const t = COPY.weapon.detail;
    const role = d.stats.find((r) => r.key === 'role')?.value;
    topEl.append(
      powerPlaque(d, w.stars + 1, [w.tierName, role].filter(Boolean).join(' · ').toUpperCase()),
    );
    if (d.graph) {
      graph = statGraph(d.graph);
      graph.show(graphMode);
      topEl.append(graph.el);
    }
    statsEl.append(
      chipRow(d.stats, {
        tierName: w.tierName,
        xpText: w.atCap ? '' : `${w.xpNow} / ${w.xpNeed}`,
        direction: movesData?.direction
          ? {
              id: movesData.direction.id,
              name: movesData.direction.name,
              title: COPY.moves.directionTitle(movesData.direction.name, movesData.direction.text),
            }
          : null,
        trait: movesData?.trait
          ? {
              id: movesData.trait.id,
              name: movesData.trait.name,
              title: COPY.moves.traitTitle(movesData.trait.name, movesData.trait.text),
            }
          : null,
        faction: movesData?.faction
          ? {
              id: movesData.faction.id,
              name: movesData.faction.name,
              title: COPY.moves.factionTitle(movesData.faction.name, movesData.faction.text),
            }
          : null,
      }),
      statPlaques(d.stats),
      nextLevelPlaque(d, w.level, w.xp, w.atCap),
    );
    const entries = [...attackEntries(movesData), ...d.does];
    const list = h('ul', 'wst-rows');
    for (const e of entries) {
      list.append(
        skillRow(e, e.kind === 'skill' && movesData?.unlock ? unlockBox(movesData.unlock) : null),
      );
    }
    const tagRow = movesData ? tagChips(tagViews(movesData)) : null;
    if (tagRow) tagRow.classList.add('wst-tags');
    restEl.append(section(t.doesTitle, ...(tagRow ? [tagRow] : []), list));
    if (keep)
      restEl.querySelector<HTMLElement>('[data-key="wp-skill"]')?.focus({ preventScroll: true });
  }

  // ---- card variant: the tiles (tier and stars, card XP) ----
  const tierValue = h('b', 'wp-tile__value px-display');
  const pipEls = Array.from({ length: STARS }, (_, i) => {
    const cell = h('i', 'bi-star');
    cell.dataset['i'] = String(i);
    return cell;
  });
  const starGauge = h('i');

  // ---- drawer: the stage ----
  let stage: HTMLElement | null = null;
  let fill: SVGPathElement | null = null;
  let pips: SVGGElement[] = [];
  let partial: SVGStopElement[] = [];
  let itemSvg: SVGSVGElement | null = null;
  const badgeNum = h('b', 'bi-num');
  const badgeSub = h('small');
  const badge = h('div', 'wp-badge');
  badge.append(badgeNum, badgeSub);
  const xpText = h('div', 'wp-xp bi-num');
  const plate = h('div', 'wp-plate');
  const plateName = h('span');
  const plateMark = h('i');
  plateMark.setAttribute('aria-hidden', 'true');
  plate.append(plateName, plateMark);

  if (variant === 'drawer') {
    stage = h('div', 'wp-stage');
    stage.setAttribute('role', 'meter');
    stage.setAttribute('aria-valuemin', '0');
    stage.setAttribute('aria-valuemax', '100');
    const ring = el('svg', { viewBox: `0 0 ${RING.w} ${RING.h}`, class: 'wp-ring' });
    ring.setAttribute('aria-hidden', 'true');
    ring.setAttribute('focusable', 'false');
    const defs = el('defs');
    const prism = el('linearGradient', { id: `${id}-prism`, x1: '0', x2: '1' });
    for (const [o, c] of [
      [0, '#ff5f9e'],
      [0.3, '#ffd24a'],
      [0.6, '#5ff0a8'],
      [1, '#5fc6ff'],
    ] as const) {
      prism.append(el('stop', { offset: String(o), 'stop-color': c }));
    }
    const glow = el('radialGradient', { id: `${id}-glow` });
    glow.append(
      el('stop', { offset: '0', 'stop-color': '#93a6bb', 'stop-opacity': '.35' }),
      el('stop', { offset: '1', 'stop-color': '#0d121b', 'stop-opacity': '0' }),
    );
    const part = el('linearGradient', { id: `${id}-part`, x1: '0', x2: '1' });
    partial = [
      el('stop', { offset: '0', 'stop-color': 'currentColor' }),
      el('stop', { offset: '0', 'stop-color': '#2a2f38' }),
    ];
    part.append(...partial);
    defs.append(prism, glow, part);
    ring.append(
      defs,
      el('circle', { cx: String(RING.cx), cy: String(RING.cy), r: '96', fill: `url(#${id}-glow)` }),
      el('ellipse', {
        cx: String(RING.cx),
        cy: String(RING.cy + 78),
        rx: '54',
        ry: '9',
        fill: 'rgba(0,0,0,.5)',
      }),
      el('path', {
        class: 'wp-track',
        d: arc(RING.from, RING.from + RING.sweep),
        fill: 'none',
        'stroke-width': '12',
        'stroke-linecap': 'round',
      }),
    );
    fill = el('path', {
      class: 'wp-fill',
      fill: 'none',
      'stroke-width': '8',
      'stroke-linecap': 'round',
    });
    ring.append(fill);
    pips = Array.from({ length: STARS }, (_, i) => {
      const angle = 90 + (i - (STARS - 1) / 2) * 17;
      const [x, y] = point(angle, RING.r);
      const g = el('g', {
        class: 'wp-pip',
        transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle - 90})`,
      });
      g.append(el('path', { d: STAR_PATH, 'stroke-width': '2', 'stroke-linejoin': 'round' }));
      ring.append(g);
      return g;
    });
    itemSvg = el('svg', { viewBox: ITEM_BOX, class: 'wp-item' });
    itemSvg.setAttribute('aria-hidden', 'true');
    itemSvg.setAttribute('focusable', 'false');
    stage.append(ring, itemSvg, badge, xpText, plate);
    stage.querySelectorAll('.wp-badge, .wp-xp, .wp-plate').forEach((n) => {
      n.setAttribute('aria-hidden', 'true');
    });
    const hero = h('div', 'wp-hero');
    hero.append(stage, topEl);
    root.append(hero, lvBox, side, statsEl, restEl);
  } else {
    const tierTile = h('div', 'wp-tile px-tile wp-tile--tier');
    const pipRow = h('span', 'wp-pips');
    pipRow.setAttribute('aria-hidden', 'true');
    pipRow.append(...pipEls);
    const mini = h('div', 'wp-mini');
    mini.setAttribute('aria-hidden', 'true');
    mini.append(starGauge);
    tierTile.append(
      h('span', 'wp-tile__label', COPY.weapon.tierLabel),
      tierValue,
      pipRow,
      starLine,
      mini,
      starHost,
    );
    const xpTile = h('div', 'wp-tile px-tile wp-tile--xp');
    xpTile.append(h('span', 'wp-tile__label', COPY.weapon.xpLabelShort), lvBox);
    root.append(tierTile, xpTile, topEl, statsEl, restEl, tagHost);
  }

  // ---- card variant: the overlay (the large level badge) ----
  let overlay: HTMLElement | null = null;
  if (variant === 'card') {
    overlay = h('div', 'wp-over');
    overlay.setAttribute('aria-hidden', 'true');
    // the level is the chip on the card itself (ui/card.ts); the overlay holds nothing
  }

  // ---- drawing ----
  /** The stats an upgrade changes, "now → after" with the gain in green. */
  function changeList(rows: readonly StatChange[]): HTMLElement | null {
    if (rows.length === 0) return null;
    const ul = h('ul', 'wp-changes');
    ul.setAttribute('aria-label', COPY.weapon.changesLead);
    for (const r of rows) {
      const li = h('li', 'wp-change');
      li.append(
        h('span', 'wp-change__label', r.label),
        h('span', 'wp-change__now bi-num', r.now),
        h('span', 'wp-change__arrow', '→'),
        h('span', 'wp-change__after bi-num', r.after),
      );
      if (r.gain) li.append(h('span', 'wp-change__gain bi-num', r.gain));
      ul.append(li);
    }
    return ul;
  }

  let sideSig = '';
  function drawSide(w: WeaponView): void {
    // star line
    if (w.starBar) {
      setStarText(starMain, w.starBar.text);
      starLine.title = w.starBar.title;
      starImpact.textContent = w.starBar.impact;
      starLine.hidden = false;
    } else {
      starMain.textContent = COPY.weapon.allStars;
      starLine.removeAttribute('title');
      starImpact.textContent = '';
      starLine.hidden = false;
    }
    starLine.style.setProperty('--gauge', `${((w.starBar?.gauge ?? 1) * 100).toFixed(1)}%`);

    const sig = JSON.stringify([
      w.stars,
      w.starBar?.ready,
      w.starBar?.dust,
      w.starStats,
      w.breakthrough,
      w.endNote,
    ]);
    if (sig === sideSig) return;
    sideSig = sig;
    const keep = root.contains(document.activeElement);
    const focused = (document.activeElement as HTMLElement | null)?.dataset['key'];

    starHost.replaceChildren();
    if (w.starBar?.ready) {
      const b = setStarText(h('button', 'button wp-add'), COPY.weapon.addStar(w.stars + 1));
      b.type = 'button';
      b.dataset.key = 'wp-star';
      b.addEventListener('click', () => opts.act('star'));
      starHost.append(b);
    } else if (w.starBar?.dust) {
      const d = w.starBar.dust;
      const b = setStarText(h('button', 'button wp-add'), d.label);
      b.type = 'button';
      b.dataset.key = 'wp-dust';
      if (!d.affordable) b.setAttribute('aria-disabled', 'true');
      b.addEventListener('click', () => {
        if (b.getAttribute('aria-disabled') !== 'true') opts.act('dust');
      });
      starHost.append(b);
    }
    const starChanges = w.starBar ? changeList(w.starStats) : null;
    if (starChanges) starHost.append(starChanges);

    tagHost.replaceChildren();
    // there is no tier-up step (DESIGN.md §5 No tier-ups): only the note
    if (w.breakthrough) {
      const note = h('p', 'wp-end wp-break', w.breakthrough);
      if (variant === 'card') note.classList.add('wp-tile', 'px-tile');
      tagHost.append(note);
    }
    const end = h('p', 'wp-end', w.endNote);
    if (variant === 'card') end.classList.add('wp-tile', 'px-tile');
    tagHost.append(end);
    if (keep && focused) {
      (root.querySelector<HTMLElement>(`[data-key="${focused}"]`) ?? starLine).focus({
        preventScroll: true,
      });
    }
  }

  let lastItem = '';
  function drawStage(entry: CardEntry, w: WeaponView): void {
    if (!stage || !fill || !itemSvg) return;
    stage.dataset.tier = w.tier;
    stage.classList.toggle('is-max', w.atCap);
    const end = RING.from + RING.sweep * Math.max(0.01, w.xp);
    fill.setAttribute('d', arc(RING.from, Math.max(end, RING.from + 3)));
    fill.style.stroke = w.atCap ? `url(#${id}-prism)` : '';
    if (entry.item !== lastItem) {
      lastItem = entry.item;
      itemSvg.innerHTML = entry.item;
    }
    const gauge = w.starBar?.gauge ?? 0;
    partial[0]?.setAttribute('offset', `${(gauge * 100).toFixed(0)}%`);
    partial[1]?.setAttribute('offset', `${(gauge * 100).toFixed(0)}%`);
    pips.forEach((g, i) => {
      const on = i < w.stars;
      const part = i === w.stars && w.stars < STARS && gauge > 0;
      g.classList.toggle('is-on', on);
      g.classList.toggle('is-part', part);
      (g.firstElementChild as SVGElement).style.fill = part ? `url(#${id}-part)` : '';
    });
    if (w.atCap) xpText.textContent = COPY.weapon.xpFull;
    else {
      xpText.replaceChildren(h('span', '', w.xpNow), h('span', '', `/ ${w.xpNeed} XP`));
    }
    xpText.classList.toggle('is-full', w.atCap);
    plateName.textContent = w.tierName;
    plateMark.textContent = '';
    plate.classList.remove('is-open');
    const pct = Math.round(w.xp * 100);
    stage.setAttribute('aria-valuenow', String(pct));
    stage.setAttribute('aria-label', COPY.weapon.panel(w.weapon));
    stage.setAttribute(
      'aria-valuetext',
      `${COPY.weapon.levelLabel(w.level, w.cap)}, ${w.tierName}, ${w.stars} of ${STARS} stars, ${w.atCap ? COPY.weapon.xpFull : COPY.weapon.xpLabel(pct)}`,
    );
  }

  function drawLevel(w: WeaponView): void {
    lvLine.textContent = w.levelLine;
    lvXp.textContent = w.xpLine;
    lvBox.classList.toggle('is-max', w.atCap);
    lvBox.setAttribute('role', 'meter');
    lvBox.setAttribute('aria-valuemin', '0');
    lvBox.setAttribute('aria-valuemax', '100');
    lvBox.setAttribute('aria-valuenow', String(Math.round(w.xp * 100)));
    lvBox.setAttribute('aria-label', COPY.weapon.panel(w.weapon));
    lvBox.setAttribute('aria-valuetext', `${w.levelLine}, ${w.xpLine}`);
    lvFill.style.width = `${(w.xp * 100).toFixed(1)}%`;
  }

  function drawTiles(w: WeaponView): void {
    tierValue.textContent = w.tierName;
    pipEls.forEach((p, i) => p.classList.toggle('bi-star--on', i < w.stars));
    starGauge.style.width = `${((w.starBar?.gauge ?? 1) * 100).toFixed(1)}%`;
    if (overlay) overlay.dataset.tier = w.tier;
  }

  let movesAt = 0;
  let movesFor = '';
  /** The three attacks: their numbers need the modifiers, so read at most twice a second. */
  function readMoves(cardId: string): void {
    const now = Date.now();
    if (cardId === movesFor && now - movesAt < 500) return;
    movesAt = now;
    movesFor = cardId;
    movesData = movesView(opts.state(), opts.content, cardId);
  }

  return {
    el: root,
    overlay,
    update(entry) {
      const w = entry.weapon;
      root.hidden = !w;
      if (overlay) overlay.hidden = !w;
      if (!w) return;
      // The panel can sit inside a scrolling sheet (the dungeon's): rebuilding its parts must not
      // clamp that sheet's scroll (UI_RULES §1 "Scroll and focus are kept").
      keepAncestorScroll(root, () => {
        root.dataset.tier = w.tier;
        badgeNum.textContent = String(w.level);
        badgeSub.textContent = w.atCap ? COPY.weapon.max : COPY.weapon.level;
        drawStage(entry, w);
        if (variant === 'card') drawTiles(w);
        drawSide(w);
        drawLevel(w);
        detailData = entry.detail;
        weaponData = w;
        readMoves(entry.id);
        renderDetail();
      });
    },
  };
}
