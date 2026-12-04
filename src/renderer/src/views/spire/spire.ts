import { BOSS_ID, trySpire, type SpireTry } from '../../../../game';
import { foeHtml } from '../../art/foes';
import { requestLoadoutMode } from '../../pages/loadoutMode';
import { fmt } from '../../settings/numberFormat';
import { h } from '../../shell/shell';
import type { TableContext, ViewHandle } from '../../table/contract';
import { teamSlots } from '../arena/arenaModel';
import { weaponBox } from '../arena/arena';
import { boxOf, cardBar, createDuelShow, type DuelShow } from '../arena/duelShow';
import '../arena/arena.css';
import '../raids/raids.css';
import { clockText, damageAt, ending, frameAt, shareText } from '../raids/raidsModel';
import { SPIRE_COPY as T } from './copy';
import { floorRows, hasSpireTeam, spireIsOpen, type FloorRow } from './spireModel';

/**
 * The Spire view (DESIGN.md: Gate Heirlooms come from the Spire): the tower's floors, highest
 * first, each with its picture, its rule and answer, its health and what its first win pays; the
 * fight, played back on the raids' stage (the same duel show: your four cards on the left, the
 * enemy on the right, the timer and the running damage in the middle); and the result with the
 * scrolls paid. A try costs nothing and the fight is decided when it starts, as in the raids.
 */

const set = (node: HTMLElement, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
};

type Mode = { kind: 'tower' } | { kind: 'fight'; floor: number };

export function createSpireView(host: HTMLElement, ctx: TableContext): ViewHandle {
  const { content } = ctx;
  host.classList.add('rd', 'spr');
  const body = h('div', 'rd__body');
  host.append(body);
  let mode: Mode = { kind: 'tower' };
  let sig = '';

  let played: { try: SpireTry; startedAt: number; skipped: boolean; show: DuelShow | null } | null =
    null;
  let live: {
    hp: HTMLElement;
    timer: HTMLElement;
    damage: HTMLElement;
    down: HTMLElement;
    cards: HTMLElement[];
    result: HTMLElement;
    skip: HTMLButtonElement;
    out: string[];
  } | null = null;

  const scrollsHeld = (): string =>
    fmt(ctx.state().resources['heirloom_scroll'] ?? (0 as unknown as never));

  function go(next: Mode): void {
    mode = next;
    sig = '';
    if (next.kind !== 'fight') {
      played?.show?.cancel();
      played = null;
      live = null;
    }
    render();
  }

  function start(floor: number): void {
    const r = trySpire(ctx.state(), content, floor);
    if (!r.ok) return;
    ctx.apply(r.state);
    played = { try: r.result, startedAt: performance.now(), skipped: false, show: null };
    go({ kind: 'fight', floor });
  }

  // ---- the tower -------------------------------------------------------------------------------

  function floorCard(row: FloorRow, canClimb: boolean): HTMLElement {
    const card = h(
      'article',
      `spr-floor px-panel is-${row.state}${row.guardian ? ' is-guardian' : ''}`,
    );
    card.dataset['floor'] = String(row.floor);
    const pic = h('div', 'spr-floor__pic');
    pic.innerHTML = foeHtml(row.art, 1);
    const info = h('div', 'spr-floor__info');
    const title = h(
      'h3',
      'px-display spr-floor__name',
      row.guardian ? T.guardian(row.floor) : T.floor(row.floor),
    );
    const chips = h('p', 'rd-boss__chips');
    chips.append(
      h('span', `rd-chip spr-state spr-state--${row.state}`, T[row.state]),
      h('span', 'rd-chip bi-num', T.health(fmt(row.hp))),
      h('span', 'rd-chip rd-chip--level bi-num', T.reward(fmt(row.scrolls))),
    );
    info.append(title, chips);
    if (row.rule) {
      const rule = h('p', 'rd-boss__trick');
      rule.append(h('b', '', `${T.rule(row.rule.name)}. `), document.createTextNode(row.rule.line));
      info.append(rule, h('p', 'rd-boss__answer', T.answer(row.rule.answer)));
    }
    if (row.state !== 'locked') {
      const fight = h(
        'button',
        'px-btn',
        row.state === 'next' ? T.fight : T.fightAgain,
      ) as HTMLButtonElement;
      fight.type = 'button';
      fight.dataset['key'] = `spire-fight-${row.floor}`;
      fight.disabled = !canClimb;
      fight.addEventListener('click', () => start(row.floor));
      info.append(fight);
    }
    card.append(pic, info);
    return card;
  }

  function buildTower(): void {
    const state = ctx.state();
    const open = spireIsOpen(state, content);
    const team = hasSpireTeam(state);
    const head = h('section', 'rd-head px-panel');
    head.append(h('h2', 'px-display', T.title), h('p', 'rd-note', T.note));
    head.append(
      h('p', 'rd-gold bi-num', T.best(state.spire.best, content.spire.floors)),
      h('p', 'bi-num spr-scrolls', T.scrolls(scrollsHeld())),
    );
    const buttons = h('div', 'rd-boss__buttons');
    const loadout = h('button', 'px-btn', T.loadout) as HTMLButtonElement;
    loadout.type = 'button';
    loadout.dataset['key'] = 'spire-loadout';
    loadout.addEventListener('click', () => {
      requestLoadoutMode('spire');
      ctx.open('cards');
    });
    const gate = h('button', 'px-btn', T.gate) as HTMLButtonElement;
    gate.type = 'button';
    gate.dataset['key'] = 'spire-gate';
    gate.addEventListener('click', () => ctx.open('summon'));
    buttons.append(loadout, gate);
    head.append(buttons);
    if (!open) head.append(h('p', 'rd-warn', T.sealed));
    else if (!team) head.append(h('p', 'rd-warn', T.noTeam));
    const list = h('div', 'rd-list spr-tower');
    if (open) list.append(...floorRows(state, content).map((r) => floorCard(r, team)));
    body.replaceChildren(head, list);
  }

  // ---- the fight -------------------------------------------------------------------------------

  function buildFight(floor: number): void {
    if (!played) return go({ kind: 'tower' });
    const row = floorRows(ctx.state(), content).find((r) => r.floor === floor);
    const info = played.try;
    const fight = info.fight;
    const name = row?.guardian ? T.guardian(floor) : T.floor(floor);
    const art = row?.art ?? content.spire.art.floors[0]!;
    const stage = h('section', 'col-floor rd-stage px-panel');
    const head = h('div', 'col-floor__head');
    head.append(h('h2', 'px-display col-floor__title', T.title));
    head.append(h('p', 'rd-stage__tags', name));
    const timer = h('p', 'rd-timer bi-num');
    const damage = h('p', 'rd-damage bi-num');
    const down = h('p', 'rd-down bi-num');
    const mid = h('div', 'col-mid rd-mid');
    mid.append(h('p', 'col-vs px-display', 'VS'), timer, damage, down);

    const cards = teamSlots(
      content,
      fight.team.filter((c) => c.id !== '').map((c) => c.id),
    ).map((slot) => weaponBox(slot));
    const youCol = h('section', 'col-side col-side--you');
    youCol.append(h('h2', 'px-display col-side__name', T.you));
    const boxes = h('div', 'col-boxes');
    boxes.append(...cards);
    youCol.append(boxes);

    const pic = h('div', 'col-box rd-bossbox');
    pic.dataset['card'] = BOSS_ID;
    pic.title = name;
    pic.innerHTML = `<span class="col-box__chips du-card__effects"></span><span class="col-box__glow"></span><span class="col-box__body rd-stage__pic">${foeHtml(art, 2)}</span>`;
    const bar = h('div', 'col-hp');
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', name);
    const hp = h('i');
    bar.append(hp);
    const rivalCol = h('section', 'col-side col-side--rival');
    rivalCol.append(h('h2', 'px-display col-side__name', name), pic, bar);

    const grid = h('div', 'col-stage rd-grid');
    grid.append(youCol, mid, rivalCol);
    const rule = h('p', 'rd-stage__trick');
    if (row?.rule) {
      rule.append(h('b', '', `${T.rule(row.rule.name)}. `), document.createTextNode(row.rule.line));
    }
    const result = h('div', 'rd-result');
    result.hidden = true;
    const skip = h('button', 'px-btn col-skip', T.skip) as HTMLButtonElement;
    skip.type = 'button';
    skip.dataset['key'] = 'spire-skip';
    skip.addEventListener('click', () => {
      if (played) {
        played.skipped = true;
        played.show?.skip();
      }
    });
    stage.append(head, grid, rule, result, skip);
    body.replaceChildren(stage);
    live = { hp, timer, damage, down, cards, result, skip, out: fight.out };
    played.show?.cancel();
    played.show = createDuelShow(
      stage,
      content,
      fight.events,
      [pic, ...cards].map(boxOf),
      ctx.sound,
      { you: fight.team, rival: [] },
    );
    renderFight();
  }

  function renderFight(): void {
    if (!played || !live || mode.kind !== 'fight') return;
    const fight = played.try.fight;
    const elapsed = played.skipped ? Infinity : (performance.now() - played.startedAt) / 1000;
    const frame = frameAt(fight, elapsed);
    live.hp.style.width = `${Math.round((1 - frame.dealt) * 1000) / 10}%`;
    set(
      live.timer,
      T.timer(
        clockText(content.spire.durationSeconds - frame.t),
        clockText(content.spire.durationSeconds),
      ),
    );
    set(live.damage, T.damage(fmt(damageAt(fight, frame)), shareText(frame.dealt)));
    set(live.down, T.teamDown(frame.down));
    live.cards.forEach((el, i) => {
      const id = el.dataset['card']!;
      el.classList.toggle('is-down', live!.out.slice(0, frame.down).includes(id));
      cardBar(el, frame.cards[i] ?? 0);
    });
    if (!played.skipped) played.show?.run(frame.t);
    live.skip.hidden = frame.done;
    if (frame.done && live.result.hidden) showResult();
  }

  function showResult(): void {
    if (!played || !live || mode.kind !== 'fight') return;
    const { fight, scrolls, floor } = played.try;
    const result = live.result;
    const end = ending(fight, content.spire.durationSeconds);
    result.dataset['ending'] = end;
    result.replaceChildren(
      h('h3', 'px-display', end === 'victory' ? T.victory : end === 'timeUp' ? T.timeUp : T.wiped),
    );
    if (end !== 'victory') result.append(h('p', '', T.lost));
    else
      result.append(
        h(
          'p',
          scrolls.gt(0) ? 'rd-gold bi-num' : 'bi-num',
          scrolls.gt(0) ? T.paid(fmt(scrolls)) : T.noPay,
        ),
      );
    const buttons = h('div', 'rd-boss__buttons');
    const again = h('button', 'px-btn', T.fightAgain) as HTMLButtonElement;
    again.type = 'button';
    again.addEventListener('click', () => start(floor));
    const back = h('button', 'px-btn', T.back) as HTMLButtonElement;
    back.type = 'button';
    back.dataset['key'] = 'spire-back';
    back.addEventListener('click', () => go({ kind: 'tower' }));
    buttons.append(again, back);
    result.append(buttons);
    result.hidden = false;
  }

  function render(): void {
    if (mode.kind === 'fight') {
      if (sig !== 'fight') {
        sig = 'fight';
        buildFight(mode.floor);
      }
      renderFight();
      return;
    }
    const s = ctx.state();
    const now = JSON.stringify([
      mode,
      s.spire,
      s.cards.modes.spire.slots,
      s.resources['heirloom_scroll']?.toString(),
    ]);
    if (now === sig) return;
    sig = now;
    buildTower();
  }

  return {
    render,
    opened() {
      if (mode.kind !== 'fight') go({ kind: 'tower' });
    },
  };
}
