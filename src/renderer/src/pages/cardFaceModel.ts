import type { Content } from '../../../data';
import { cardFaction, cardInfo, type CardInfo, type GameState } from '../../../game';
import { COPY } from '../copy';
import type { CardFace } from '../ui/cardFace';

/**
 * What the full-art card face shows (DESIGN.md §5 "Full-art layout"): the level and the progress to the next one. Pure view-model code; the numbers come from
 * the game's own exports.
 */

/** The face of one card. */
export function cardFaceOf(info: CardInfo, content: Content): CardFace {
  const { owned, card } = info;
  const id = card.job === 'fighting' ? (card.direction ?? null) : null;
  const rule = id ? content.moves.directions[id] : null;
  const factionId = cardFaction(content, card.id);
  const faction = factionId ? content.moves.factions[factionId] : null;
  const cap = info.levelCap;
  let progress = 0;
  if (owned && cap !== null) {
    if (info.xpToNext && info.xpToNext.gt(0))
      progress = Math.min(1, Math.max(0, owned.xp.div(info.xpToNext).toNumber()));
    else progress = 1; // at the level cap
  }
  return {
    level: owned && cap !== null ? { value: owned.level, cap } : null,
    progress,
    direction:
      id && rule
        ? { id, name: rule.name, title: COPY.moves.directionTitle(rule.name, rule.text) }
        : null,
    faction:
      factionId && faction
        ? {
            id: factionId,
            name: faction.name,
            title: COPY.moves.factionTitle(faction.name, faction.theme),
          }
        : null,
  };
}

/** The face of a card by id, or null when the id is unknown. */
export function cardFaceFor(content: Content, state: GameState, cardId: string): CardFace | null {
  const info = cardInfo(state, content, cardId);
  return info ? cardFaceOf(info, content) : null;
}
