import type { Content } from '../../../../data';
import {
  Decimal,
  spireFloor,
  spireFloorHp,
  spireModifiers,
  spireOpen,
  type GameState,
} from '../../../../game';

/** One floor of the tower as the screen lists it. */
export interface FloorRow {
  floor: number;
  guardian: boolean;
  art: string;
  state: 'beaten' | 'next' | 'locked';
  hp: Decimal;
  scrolls: Decimal;
  rule: { name: string; line: string; answer: string; kind: string } | null;
}

/** How many floors above the next one the tower shows (the rest stay hidden). */
export const FLOORS_AHEAD = 2;
/** How many beaten floors under the next one the tower lists (they can be fought again for no pay). */
export const FLOORS_BACK = 5;

/**
 * The floors to list, the highest first (a tower grows upward): a few above the next one (what is
 * coming) down to a few beaten ones, so the next floor is always near the top of the list.
 */
export function floorRows(state: GameState, content: Content): FloorRow[] {
  const top = Math.min(content.spire.floors, state.spire.best + 1 + FLOORS_AHEAD);
  const mods = spireModifiers(state, content);
  const rows: FloorRow[] = [];
  for (let f = top; f >= Math.max(1, state.spire.best + 1 - FLOORS_BACK); f--) {
    const info = spireFloor(content, f);
    rows.push({
      floor: f,
      guardian: info.guardian,
      art: info.art,
      state: f <= state.spire.best ? 'beaten' : f === state.spire.best + 1 ? 'next' : 'locked',
      hp: spireFloorHp(content, f, mods),
      scrolls: info.scrolls,
      rule: info.rule
        ? {
            name: info.rule.name,
            line: info.rule.trick.line,
            answer: info.rule.trick.answer,
            kind: info.rule.trick.kind,
          }
        : null,
    });
  }
  return rows;
}

export function spireIsOpen(state: GameState, content: Content): boolean {
  return spireOpen(state, content);
}

export function hasSpireTeam(state: GameState): boolean {
  return state.cards.modes.spire.slots.some((id) => id !== null);
}
