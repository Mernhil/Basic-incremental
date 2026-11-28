import { ContentValidationError, loadContent, type Content } from '../../data';
import {
  Decimal,
  GameLoop,
  createNewGame,
  createSaveText,
  defaultRng,
  exportSaveString,
  loadBestSave,
  accountInfo,
  starterPickDue,
  starterUnlockDue,
  checkAchievements,
  claimableQuests,
  claimAllQuests,
  claimQuest,
  collectModifiers,
  rewardTrack,
  gemMastery,
  incomePerSecond,
  nextGoals,
  questPopup,
  questsByGroup,
  resolveGlobal,
  simulateOffline,
  type GameState,
  type OfflineSummary,
  type QuestEntry,
  syncSeason,
  type TickReport,
  type TierUp,
} from '../../game';
import { fmt } from './settings/numberFormat';
import { COPY } from './copy';
import { coinAmount, isMoney } from './settings/coins';
import {
  applyGlobalTheme,
  assertVisualsImplemented,
  configureCardLevels,
  withDevTable,
} from './theme/apply';
import { createDetailsPanel } from './shell/details';
import {
  isCrystal,
  isHeaderResource,
  moneyCoinArt,
  resourceIconId,
  resourceIconMarkup,
} from './ui/resourceIcons';
import { createShell, h, type Currency } from './shell/shell';
import { createTable } from './table/table';
import { allPieces, allViews } from './table/registry';
import type { TableContext, ViewId } from './table/contract';
import { levelBadge, levelUpView, trackView } from './pages/accountModel';
import { createRewardTrack } from './shell/rewardTrack';
import { tipTable } from './shell/tooltip';
import { unlockToast } from './pages/achievementsModel';
import { toast } from './stage/toast';
import { showTutorialHandout } from './stage/tutorialReveal';
import { createCardsModel } from './pages/cardsAdapter';
import { cardItemArt, loadoutProps } from './pages/loadoutCards';
import {
  goalRows,
  questRow,
  rewardText,
  type GoalRow,
  type QuestRow,
} from './pages/progressionModel';
import { createQuestScroll } from './shell/quest';
import { playClaim } from './shell/claimFly';
import { centreOf } from './stage/fly';
import { playTierUps } from './stage/tierUp';
import { installArtDefs } from './art/defs';
import { createDirector } from './stage/director';
import { setNumberMotion, setPixelTick } from './stage/numbers';
import { installPixelNumbers, refreshPixelNumbers } from './ui/pixelNumbers';
import { showWelcomeBack } from './stage/welcome';
import { showStarterPick } from './stage/starterPick';
import { initSound, playSound } from './sound/engine';
import { createMuteToggle } from './sound/controls';
import { onPrefs, prefs, setPrefs } from './settings/prefs';
import { setDuelPace } from './stage/duelPace';

const TICK_INTERVAL_MS = 100;
const CLEAR_NOTICE_MS = 12_000;

function showFatal(root: HTMLElement, error: unknown): void {
  const box = h('pre', 'fatal');
  box.setAttribute('role', 'alert');
  box.textContent =
    error instanceof ContentValidationError
      ? `${COPY.load.badData}\n\n${error.message}`
      : `${COPY.load.failed}\n\n${error instanceof Error ? error.message : String(error)}`;
  root.append(box);
}

/** Loads content and the save, applies offline progress, builds the pages and runs the loop. */
export async function startGame(root: HTMLElement, version: string): Promise<void> {
  let content: Content;
  try {
    content = loadContent();
    assertVisualsImplemented(content);
    configureCardLevels(content);
  } catch (error) {
    showFatal(root, error);
    return;
  }

  // ---- load ----
  const files = await window.api.readSave();
  let best: ReturnType<typeof loadBestSave>;
  try {
    best = loadBestSave(files.primary, files.backup, content);
    // A file that exists but could not be read is copied aside before anything is written, so
    // the new game's first save never destroys it (and if it cannot be kept, nothing is written).
    if (best.errors.length > 0) await window.api.keepUnreadableSave();
  } catch (error) {
    showFatal(root, error);
    return;
  }
  const startedAt = Date.now();
  let state = best.save?.state ?? createNewGame(content);
  let summary: OfflineSummary | null = null;
  if (best.save) {
    const offline = simulateOffline(state, content, best.save.savedAt, startedAt, defaultRng);
    state = offline.state;
    summary = offline.summary;
  }
  const loop = new GameLoop(state, content, defaultRng, startedAt);
  loop.setDuelSpeed(prefs().duelSpeed);
  const applyTheme = (): void => {
    applyGlobalTheme(content, withDevTable(loop.state.cosmetics.loadout));
    setNumberMotion(resolveGlobal(content, loop.state.cosmetics.loadout).tick?.visual.effect);
    setPixelTick(getComputedStyle(document.documentElement).getPropertyValue('--bi-tick-px'));
    refreshPixelNumbers();
  };
  applyTheme();

  // ---- layout ----
  const KIND_ICON = {
    tree_gem: 'wood',
    mine_gem: 'ore',
    material: 'material',
    currency: 'material',
    scroll: 'portal',
    prestige: 'starlight', // swapped for the equipped Starlight coin through `art`
  } as const;
  installArtDefs();
  // The header shows only Money and the two crystals (DESIGN.md §11); every other resource lives
  // behind the Details button, where its coins fly. Icons are swappable ids (ui/resourceIcons).
  const currencies: Currency[] = content.resources.map((r) => {
    const iconId = resourceIconId(r);
    const art = resourceIconMarkup(r);
    return {
      id: r.id,
      name: r.name,
      icon: KIND_ICON[r.kind],
      iconId,
      inDetails: !isHeaderResource(r),
      crystal: isCrystal(r),
      ...(art ? { art } : {}),
      tip: () => `${r.name}: ${fmt(loop.state.resources[r.id] ?? new Decimal(0))}`,
    };
  });
  // the account level tooltip: XP, points to spend, and what the badge opens
  const levelTip = (): HTMLElement => {
    const v = levelBadge(accountInfo(loop.state, content));
    const box = tipTable(COPY.shell.level(v.level), [
      ['XP', v.xpText],
      ['Skill points', String(v.points)],
    ]);
    const p = (text: string) => {
      const el = document.createElement('p');
      el.className = 'shell-tip__note';
      el.textContent = text;
      box.append(el);
    };
    p(COPY.account.tipXp);
    p(COPY.account.tipOpen);
    return box;
  };
  const shell = createShell({
    version,
    currencies,
    coins: (id, amount) => (isMoney(content, id) ? coinAmount(content.coins, amount) : null),
    coinArt: moneyCoinArt,
    levelTip,
    onLevel: () => {
      if (track.isOpen()) track.close();
      else track.open(trackView(content, rewardTrack(loop.state, content)), levelOf());
    },
  });
  const levelOf = (): number => {
    const info = accountInfo(loop.state, content);
    return info.level;
  };
  const track = createRewardTrack(shell.track, {
    content,
    setOpen: (open) => shell.setTrackOpen(open),
    returnFocus: () => shell.levelButton.focus({ preventScroll: true }),
  });
  shell.setLevel(levelBadge(accountInfo(loop.state, content)));
  installPixelNumbers(shell.el);
  // the one table (UI_RULES.md §2, "The table"): the window, the wings, the dock and the views
  const table = createTable();
  shell.main.append(table.el);
  const app = shell.notices;
  const director = createDirector(content, () => loop.state);

  if (best.errors.length > 0) {
    const warning = h(
      'p',
      'notice notice--warning',
      best.source === 'backup' ? COPY.load.usedBackup : COPY.load.startedFresh,
    );
    warning.setAttribute('role', 'alert');
    app.append(warning);
  }

  initSound();
  shell.tools.append(createMuteToggle());
  // UI click for plain buttons; buy buttons and stage moments play their own sounds
  document.addEventListener('click', (e) => {
    const btn = (e.target as Element | null)?.closest?.('button');
    if (btn && !btn.classList.contains('buy-btn')) playSound('click');
  });
  if (summary) showWelcomeBack(summary, content, shell, playSound);

  // tier-up moments from the loop, purchases and card upgrades (DESIGN.md §12)
  const onTierUps = (list: TierUp[]): void =>
    playTierUps(list, {
      content,
      sound: playSound,
      cardProps: (id) => loadoutProps(content, loop.state, id),
    });

  // the goal list under the header's Goals button (DESIGN.md §10); a goal opens its view.
  // Goals worked out once a second.
  const goalView = (row: GoalRow): ViewId | 'dungeon' | null => {
    switch (row.page) {
      case 'production':
        return 'logging';
      case 'dungeons':
        return 'dungeon';
      case 'home':
        return null;
      default:
        return row.page;
    }
  };
  /** A goal's place: a view over the table, the dungeon screen (the one dungeon view), or just the table. */
  const goTo = (id: ViewId | 'dungeon' | null): void => {
    if (id === 'dungeon') {
      table.host.close();
      table.setScreen('dungeon');
    } else if (id) table.open(id, shell.goalsButton);
    else table.host.close();
  };
  const openPage = (page: QuestRow['page'], target = ''): void => {
    const id = goalView({ id: target, page } as GoalRow);
    goTo(id);
  };
  const claimQuests = (ids: readonly string[] | null): void => {
    const r = ids ? claimQuest(loop.state, content, ids[0]!) : claimAllQuests(loop.state, content);
    if (!r.ok) return;
    const gains = r.quests.flatMap((q) =>
      q.reward.map((x) => rewardText(content, { ...q, reward: [x] })),
    );
    // where each quest's icons start: its own Claim button (the Goals button if it is not shown);
    // measured now, before the list is rebuilt
    const goalsAt = centreOf(shell.goalsButton);
    const batches = r.quests.map((q) => {
      const button = quest.claimButton(q.id);
      const box = button?.getBoundingClientRect();
      return {
        from: box && box.width > 0 ? centreOf(button!) : goalsAt,
        rewards: q.reward.map((x) => ({ resource: x.resource, amount: x.amount })),
      };
    });
    applyAndSave(r.state);
    playClaim(shell, batches, (id) => {
      const res = content.resourceById.get(id);
      return !!res && isHeaderResource(res);
    });
    playSound('achievement');
    toast(
      COPY.progress.quests.claimedToast(r.quests.length),
      gains.slice(0, 6),
      'milestone',
      'gold',
    );
    renderQuest(performance.now(), true);
  };
  const quest = createQuestScroll(shell.goals, {
    claim: (id) => claimQuests([id]),
    claimAll: () => claimQuests(null),
    open: (page, id) => openPage(page, id),
    openHint: (row) => goTo(goalView(row)),
  });
  let questAt = 0;
  function renderQuest(now: number, force = false): void {
    if (!force && now - questAt < 1000) return;
    questAt = now;
    const popup = questPopup(loop.state, content);
    const rowOf = (e: QuestEntry): QuestRow => questRow(content, e);
    const hint = goalRows(nextGoals(loop.state, content, 1))[0] ?? null;
    quest.update({
      claimable: popup.claimable.map(rowOf),
      next: popup.next.map(rowOf),
      hint,
      groups: [...questsByGroup(loop.state, content)].map(([id, list]) => ({
        id,
        rows: list.map(rowOf),
      })),
    });
    shell.setGoals(claimableQuests(loop.state));
  }
  // every opening starts on the short list, with the numbers of this moment
  shell.goalsButton.addEventListener('click', () => {
    quest.showList();
    renderQuest(performance.now(), true);
  });

  // achievement unlocks (DESIGN.md §11): a toast and the sticker sound wherever they happen;
  // the sticker itself is slapped into the book when the page next shows it
  const celebrateAchievements = (ids: readonly string[]): void => {
    if (ids.length === 0) return;
    playSound('achievement');
    for (const id of ids) {
      const t = unlockToast(content, id);
      if (t) toast(t.title, t.detail, 'milestone', 'gold');
    }
  };

  // account level-ups (DESIGN.md §10): the badge rings, a fanfare, and a toast listing what
  // the new levels gave (skill points, crystals, a cosmetic, cost cap)
  const celebrateLevel = (from: number, to: number): void => {
    if (to <= from) return;
    const v = levelUpView(content, rewardTrack(loop.state, content), from, to);
    playSound('levelUp');
    shell.flashLevel();
    toast(v.title, v.lines, 'milestone', v.big ? 'prismatic' : 'gold');
    track.update(trackView(content, rewardTrack(loop.state, content)), levelOf());
  };

  const applyAndSave = (next: GameState): void => {
    // actions (buys, pulls, star-ups, equips, ascensions) unlock what they earned right away
    const before = loop.state.account.level;
    const checked = checkAchievements(next, content);
    loop.state = checked.state;
    celebrateLevel(before, loop.state.account.level);
    celebrateAchievements(checked.unlocked);
    rendered();
    void save(); // purchases are saved right away, not at the next autosave
  };

  // one card view model for the Cards view and the dungeon's weapon panel
  const cardsModel = createCardsModel(content, (id, owned) =>
    cardItemArt(content, id, owned, loop.state),
  );
  let lastSavedAt: number | null = null;
  const tableCtx: TableContext = {
    content,
    state: () => loop.state,
    apply: applyAndSave,
    director,
    coins: shell,
    sound: playSound,
    onTierUps,
    cards: cardsModel,
    applyTheme,
    version,
    duelSpeed: {
      chosen: () => prefs().duelSpeed,
      set: (speed) => {
        step(); // the time so far runs at the old speed
        setPrefs({ duelSpeed: speed });
        loop.setDuelSpeed(speed);
        syncDuelPace();
      },
    },
    save: {
      exportText: () => {
        step();
        return exportSaveString(loop.state, Date.now());
      },
      replace: (imported) => {
        loop.reset(imported, Date.now());
        applyTheme();
        rendered();
        void save();
      },
      lastSavedAt: () => lastSavedAt,
    },
    open: (id) => table.open(id),
    close: () => table.host.close(),
    current: () => table.host.current(),
  };
  table.build(allViews(), allPieces(), tableCtx);

  const details = createDetailsPanel({
    content,
    state: () => loop.state,
    masteryTier: (id) => gemMastery(loop.state, content, id).tier,
    returnFocus: () => shell.detailsButton,
    onToggle: (open) => shell.detailsButton.setAttribute('aria-expanded', String(open)),
  });
  shell.detailsButton.addEventListener('click', () => {
    if (details.isOpen()) details.close();
    else details.open();
  });

  root.replaceChildren(shell.el, details.el);

  // ---- behaviour ----
  const rendered = (): void => {
    const s = loop.state;
    const mods = collectModifiers(s, content);
    for (const r of content.resources) {
      const header = isHeaderResource(r);
      // only the header chips show a rate, worked out for Money and the crystals too
      shell.setCurrency(
        r.id,
        s.resources[r.id] ?? new Decimal(0),
        header ? incomePerSecond(s, content, r.id, mods) : null,
      );
    }
    shell.setLevel(levelBadge(accountInfo(s, content)));
    details.update();
    renderQuest(performance.now());
    table.render(performance.now());
  };

  /** The duel's animations follow the speed a Challenge runs at; farming plays at the real pace. */
  const syncDuelPace = (): void =>
    setDuelPace(loop.state.combat.challenge ? loop.effectiveDuelSpeed : 1);

  /** Steps the loop, announces first clears and hands the report to the stage director. */
  const step = (): void => {
    const before = loop.state;
    const report = loop.step(Date.now());
    // the arena's and the raids' 4-week season clock (a chest is made when a season ends)
    const seasoned = syncSeason(loop.state, content, Date.now());
    if (seasoned !== loop.state) applyAndSave(seasoned);
    syncDuelPace();
    announce(report);
    if (report.accountLevel) {
      if (document.hidden) {
        track.update(trackView(content, rewardTrack(loop.state, content)), levelOf());
      } else celebrateLevel(report.accountLevel.from, report.accountLevel.to);
    }
    if (!document.hidden) celebrateAchievements(report.achievements);
    director.afterStep(report, before, loop.state);
    if (report.tierUps.length > 0 && !document.hidden) onTierUps(report.tierUps);
  };
  const announce = (report: TickReport): void => {
    for (const id of report.cleared) {
      const name = content.dungeonById.get(id)?.name ?? content.trialById.get(id)?.name ?? id;
      const opened = [
        ...report.unlockedDungeons.map(
          (d) => content.dungeonById.get(d)?.name ?? content.trialById.get(d)?.name ?? d,
        ),
        ...report.unlockedMines.map((m) => content.mineById.get(m)?.name ?? m),
      ];
      const note = h('p', 'notice', COPY.dungeons.clearedNotice(name, COPY.dungeons.and(opened)));
      note.setAttribute('role', 'status');
      app.append(note);
      window.setTimeout(() => note.remove(), CLEAR_NOTICE_MS);
    }
  };

  const save = async (): Promise<void> => {
    step();
    try {
      await window.api.writeSave(createSaveText(loop.state, Date.now()));
      lastSavedAt = Date.now();
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error('Save failed:', reason);
      toast(COPY.save.heading, COPY.save.writeFailed(reason));
    }
  };

  let unlockTicks = 0;
  window.setInterval(() => {
    step();
    rendered();
    // the tutorial area hands out a card at each milestone floor (DESIGN.md section 2)
    if (unlockTicks % 5 === 0 && !starterPickDue(loop.state, content)) {
      showTutorialHandout(content, { state: () => loop.state, apply: applyAndSave }, () =>
        playSound('click'),
      );
    }
    // a dungeon cleared on Nightmare or reached in the endless opens one more starter weapon
    if (++unlockTicks % 10 === 0 && starterUnlockDue(loop.state, content)) {
      showStarterPick(content, { state: () => loop.state, apply: applyAndSave }, () =>
        playSound('click'),
      );
    }
  }, TICK_INTERVAL_MS);
  director.start();

  // autosave on the interval chosen in Settings
  let autosaveTimer = 0;
  let autosaveEvery = 0;
  const scheduleAutosave = (seconds: number): void => {
    if (seconds === autosaveEvery) return;
    autosaveEvery = seconds;
    window.clearInterval(autosaveTimer);
    autosaveTimer = window.setInterval(() => void save(), seconds * 1000);
  };
  scheduleAutosave(prefs().autosaveSeconds);
  onPrefs((p) => scheduleAutosave(p.autosaveSeconds));
  window.api.onFlushRequest(() => {
    void save().finally(() => window.api.flushDone());
  });

  // The dev cheats panel (DESIGN.md §2): dev builds only. Vite drops this import from a release
  // build, and the main process says no in a packaged app.
  // The local dev build (the local dev build) bakes in __BI_DEV_BUILD__ so the same import stays.
  if (import.meta.env.DEV || __BI_DEV_BUILD__) {
    void window.api.devCheatsEnabled().then(async (enabled) => {
      if (!enabled) return;
      const { installDevPanel } = await import('./dev/devPanel');
      const { devResetGame } = await import('../../game/dev');
      installDevPanel({
        content,
        state: () => loop.state,
        apply: applyAndSave,
        speed: () => loop.speed,
        setSpeed: (speed) => {
          step(); // the time so far runs at the old speed
          loop.setSpeed(speed);
        },
        resetGame: async (keepCosmetics) => {
          await save(); // the backup is of the latest state
          const backup = await window.api.devBackupSave();
          const fresh = devResetGame(loop.state, content, { keepCosmetics });
          loop.reset(fresh, Date.now());
          await window.api.writeSave(createSaveText(fresh, Date.now()));
          window.api.devReloadView();
          return backup;
        },
      });
    });
  }

  rendered();
  table.enter();
  // a new game, or a save from before the starter weapon, picks its starter (DESIGN.md §2)
  if (starterPickDue(loop.state, content)) {
    showStarterPick(content, { state: () => loop.state, apply: applyAndSave }, () =>
      playSound('click'),
    );
  }
  await save(); // a fresh game gets a save file right away
}
