import type { MoveEffectKind } from '../../../data';
import { statIconUrl, type StatIcon } from '../art/statIcons';
import { h } from '../shell/shell';
import type { TagView } from '../pages/synergyModel';
import './effectTags.css';

/**
 * The effect icon and the setup / payoff tags (DESIGN.md Abilities read at a glance and combine).
 * There are no effect badge pictures in the game yet, so each effect kind borrows the stat icon
 * that fits it (damage, health, speed, crit, dps); the picture is a stand-in for the badges.
 */
const ICON: Record<MoveEffectKind, StatIcon> = {
  wound: 'damage',
  expose: 'damage',
  weaken: 'dps',
  stagger: 'speed',
  mark: 'crit',
  execute: 'crit_damage',
  rally: 'dps',
  haste: 'speed',
  focus: 'crit',
  charge: 'speed',
  heal: 'health',
  regen: 'health',
  shield: 'health',
  drain: 'health',
  ward: 'health',
};

/** A small icon for an effect kind. */
export function effectIcon(kind: MoveEffectKind): HTMLImageElement {
  const img = h('img', `fx-icon fx-icon--${kind}`);
  img.src = statIconUrl(ICON[kind]);
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  return img;
}

/** The "Sets up: Mark" and "Pays off: Mark" chips of one card. */
export function tagChips(tags: readonly TagView[]): HTMLElement | null {
  if (tags.length === 0) return null;
  const row = h('span', 'fx-tags');
  for (const t of tags) {
    const chip = h('span', `fx-tag fx-tag--${t.kind}`);
    chip.append(
      h('b', 'fx-tag__label', `${t.label}:`),
      document.createTextNode(` ${t.words.join(', ')}`),
    );
    row.append(chip);
  }
  return row;
}
