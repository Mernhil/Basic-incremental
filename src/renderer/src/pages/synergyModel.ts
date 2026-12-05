import type { Content, MoveEffectKind } from '../../../data';
import {
  loadoutSynergy,
  modeView,
  type CardTags,
  type LoadoutMode,
  type GameState,
  type TeamBonusState,
} from '../../../game';
import { COPY } from '../copy';

/**
 * What the Loadouts page says about the four cards together (DESIGN.md Abilities read at a glance
 * and combine): the combos they make ("Mark, then strike: active"), the team bonuses of cards that
 * belong together, and each card's own "Sets up" and "Pays off" tags. Pure; the page draws it.
 */

export interface TagView {
  /** "Sets up" or "Pays off". */
  label: string;
  /** The effect words, "Mark". */
  words: string[];
  kind: 'setup' | 'payoff';
}

export interface ComboView {
  id: string;
  text: string;
  active: boolean;
}

export interface BonusView {
  id: string;
  /** "Fire team x3: +10% damage", or the hint "Fire team: 1 of 2 cards". */
  text: string;
  active: boolean;
}

export interface SynergyView {
  combos: ComboView[];
  bonuses: BonusView[];
  /** Tags by card id. */
  tags: Map<string, TagView[]>;
}

const word = (k: MoveEffectKind): string => COPY.synergy.effect[k];

function bonusValue(b: TeamBonusState): string {
  const crit = b.stat === 'combat.critChance' || b.stat === 'combat.critDamage';
  const v = crit ? Math.round(b.value * 100) : b.value;
  return `+${v}%`;
}

function bonusName(b: TeamBonusState): string {
  if (!b.id.startsWith('family:')) return b.name;
  const kind = b.id.slice('family:'.length);
  return COPY.synergy.family(kind.charAt(0).toUpperCase() + kind.slice(1));
}

/** One card's "Sets up" and "Pays off" tags. */
export function tagViews(tags: { tags: CardTags }): TagView[] {
  const c = COPY.synergy;
  const out: TagView[] = [];
  if (tags.tags.setsUp.length)
    out.push({ label: c.setsUp, words: tags.tags.setsUp.map(word), kind: 'setup' });
  if (tags.tags.paysOff.length)
    out.push({ label: c.paysOff, words: tags.tags.paysOff.map(word), kind: 'payoff' });
  return out;
}

export function synergyView(state: GameState, content: Content, mode: LoadoutMode): SynergyView {
  const s = loadoutSynergy(modeView(state, mode === 'training' ? 'dungeons' : mode), content);
  const c = COPY.synergy;
  const combos = s.combos.map((x): ComboView => {
    const w = word(x.setup);
    const text =
      x.state === 'active'
        ? c.active(x.name)
        : x.state === 'needs-setup'
          ? c.needsSetup(x.name, w)
          : c.needsPayoff(x.name, w);
    return { id: x.id, text, active: x.state === 'active' };
  });
  const bonuses: BonusView[] = [];
  for (const b of s.bonuses) {
    const name = bonusName(b);
    if (b.active)
      bonuses.push({ id: b.id, text: c.bonus(name, b.count, bonusValue(b), b.text), active: true });
    else if (b.id.startsWith('element:') || b.id.startsWith('faction:'))
      bonuses.push({ id: b.id, text: c.hint(name, b.count), active: false });
  }
  const tags = new Map<string, TagView[]>();
  for (const card of s.cards) {
    tags.set(card.id, tagViews(card));
  }
  return { combos, bonuses, tags };
}
