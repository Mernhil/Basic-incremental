import type { GameState } from '../../../game';

/**
 * Key that changes whenever the fighting loadout, one of its cards' rank / level or the worn cosmetics
 * (borders, finishes: they decide whether a card shows its pixel kit) do. The duel's hand is rebuilt
 * on a new key; without the cosmetics it kept the card look it was built with.
 */
export function loadoutKey(state: GameState): string {
  return JSON.stringify([
    state.cardSkins,
    state.cosmetics.loadout,
    ...state.cards.loadouts.fighting.slots.map((id) => {
      const owned = id ? state.cards.owned[id] : undefined;
      return owned ? [id, owned.tier, owned.stars, owned.level] : null;
    }),
  ]);
}
