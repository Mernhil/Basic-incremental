import type { Content } from '../data';
import { loadoutProblem, type CardFailure, type CardResult } from './cards';
import { collectModifiers, type Modifier } from './modifiers';
import { cloneState, LOADOUT_SLOTS, type CardLoadout, type GameState } from './state';

/**
 * A loadout per mode (DESIGN.md section 2, Fights). Dungeons, Raids, Arena and Training each have a
 * fighting loadout of their own. Dungeons is `cards.loadouts.fighting` (the one every dungeon rule
 * reads), Raids and Arena are `cards.modes`, Training is the dummy's trial team. A card may sit in
 * several modes; each mode keeps the loadout rules (four slots, Heirloom and starter limits, cost cap).
 */

export type LoadoutMode = 'dungeons' | 'raids' | 'arena' | 'spire' | 'training';

export const LOADOUT_MODES: readonly LoadoutMode[] = [
  'dungeons',
  'raids',
  'arena',
  'spire',
  'training',
];

/** The slots of a mode's loadout, back left to back right. */
export function modeSlots(state: GameState, mode: LoadoutMode): (string | null)[] {
  if (mode === 'dungeons') return [...state.cards.loadouts.fighting.slots];
  if (mode === 'training')
    return Array.from({ length: LOADOUT_SLOTS }, (_, i) => state.dummy.team[i] ?? null);
  return [...state.cards.modes[mode].slots];
}

/**
 * The state as a mode sees it: the same game with that mode's loadout in the fighting place, so
 * `buildTeam` and `collectModifiers` give the mode's team. Dungeons is the state itself. A view is
 * for reading a fight; never keep or save it.
 */
export function modeView(
  state: GameState,
  mode: 'dungeons' | 'raids' | 'arena' | 'spire',
): GameState {
  if (mode === 'dungeons') return state;
  return {
    ...state,
    cards: {
      ...state.cards,
      loadouts: { fighting: { slots: [...state.cards.modes[mode].slots] } },
    },
  };
}

/**
 * Puts a card in one slot of a mode's loadout (or empties it with null); a card already in another
 * slot of the same loadout swaps places. Checked like the Dungeons loadout, on that loadout alone.
 */
export function setModeSlot(
  state: GameState,
  content: Content,
  mode: LoadoutMode,
  slot: number,
  cardId: string | null,
  modifiers?: readonly Modifier[],
): CardResult {
  if (!Number.isInteger(slot) || slot < 0 || slot >= LOADOUT_SLOTS) {
    return { ok: false, reason: 'invalid-slot' };
  }
  const slots = modeSlots(state, mode);
  if (cardId !== null) {
    const from = slots.indexOf(cardId);
    if (from !== -1) slots[from] = slots[slot] ?? null;
  }
  slots[slot] = cardId;
  return setModeLoadout(state, content, mode, { slots }, modifiers);
}

/** Replaces a mode's whole loadout after checking it. */
export function setModeLoadout(
  state: GameState,
  content: Content,
  mode: LoadoutMode,
  loadout: CardLoadout,
  modifiers?: readonly Modifier[],
): CardResult {
  const view =
    mode === 'dungeons' ? state : modeView(state, mode === 'training' ? 'dungeons' : mode);
  const problem = loadoutProblem(
    view,
    content,
    'fighting',
    loadout,
    modifiers ?? collectModifiers(view, content),
  );
  if (problem) return { ok: false, reason: problem };
  const next = cloneState(state);
  const copy = { slots: [...loadout.slots] };
  if (mode === 'dungeons') next.cards.loadouts.fighting = copy;
  else if (mode === 'training') next.dummy.team = copy.slots;
  else next.cards.modes[mode] = copy;
  return { ok: true, state: next };
}

/**
 * A mode that has no card at all gets a copy of the Dungeons loadout. Used where the game hands a
 * first card out (the starter pick, a tutorial hand-out), so a new player's Raids and Arena teams
 * are not left empty.
 */
export function copyTeamToEmptyModes(state: GameState): void {
  const team = state.cards.loadouts.fighting.slots;
  for (const mode of ['raids', 'arena', 'spire'] as const) {
    if (state.cards.modes[mode].slots.every((id) => id === null)) {
      state.cards.modes[mode] = { slots: [...team] };
    }
  }
}

/** A card the paste left out, with the loadout rule it broke. */
export interface PasteLeftOut {
  cardId: string;
  reason: CardFailure;
}

export type PasteResult =
  { ok: true; state: GameState; left: PasteLeftOut[] } | { ok: false; reason: CardFailure };

/**
 * Pastes a copied team into a mode: every card keeps its slot when it fits that mode's rules (owned,
 * a fighting card, Heirloom and starter limits, cost cap), taken left to right; a card that does not
 * fit is left out and reported. The target loadout is replaced as a whole.
 */
export function pasteModeLoadout(
  state: GameState,
  content: Content,
  mode: LoadoutMode,
  copied: readonly (string | null)[],
  modifiers?: readonly Modifier[],
): PasteResult {
  if (copied.length !== LOADOUT_SLOTS) return { ok: false, reason: 'invalid-slot' };
  const view =
    mode === 'dungeons' ? state : modeView(state, mode === 'training' ? 'dungeons' : mode);
  const mods = modifiers ?? collectModifiers(view, content);
  const slots: (string | null)[] = Array.from({ length: LOADOUT_SLOTS }, () => null);
  const left: PasteLeftOut[] = [];
  copied.forEach((id, i) => {
    if (id === null) return;
    const problem = loadoutProblem(
      view,
      content,
      'fighting',
      { slots: slots.map((s, j) => (j === i ? id : s)) },
      mods,
    );
    if (problem) left.push({ cardId: id, reason: problem });
    else slots[i] = id;
  });
  const set = setModeLoadout(state, content, mode, { slots }, mods);
  return set.ok ? { ok: true, state: set.state, left } : { ok: false, reason: set.reason };
}
