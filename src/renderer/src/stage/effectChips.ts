/**
 * The effect chips over a card and under the enemy's name (DESIGN.md §2 Animations for buffs and
 * debuffs). One chip per effect kind; a chip already showing is left alone, so only a new effect
 * plays its entrance. The look is CSS in `arena.css` (transform and opacity only, none under
 * reduced motion); this only keeps the list of chips in step with the kinds.
 */
import { effectChips } from '../../../game';
import type { MoveEffectKind } from '../../../data';

/** Brings the chips in `host` to match `kinds`. Returns the key of what is shown, to skip equal calls. */
export function setEffectChips(host: HTMLElement, kinds: readonly MoveEffectKind[]): void {
  const chips = effectChips(kinds);
  const key = chips.map((c) => c.kind).join(',');
  if (host.dataset['chips'] === key) return;
  host.dataset['chips'] = key;
  const have = new Map<string, HTMLElement>();
  for (const el of Array.from(host.children) as HTMLElement[])
    have.set(el.dataset['kind'] ?? '', el);
  const want = new Set(chips.map((c) => c.kind as string));
  for (const [kind, el] of have) if (!want.has(kind)) el.remove();
  let prev: HTMLElement | null = null;
  for (const c of chips) {
    let el = have.get(c.kind);
    if (!el) {
      el = document.createElement('span');
      el.className = `du-chip du-chip--${c.side} du-chip--${c.kind}`;
      el.dataset['kind'] = c.kind;
      el.textContent = c.word;
    }
    host.insertBefore(el, prev ? prev.nextSibling : host.firstChild);
    prev = el;
  }
  host.classList.toggle('has-ward', want.has('ward'));
  host.parentElement?.classList.toggle('is-warded', want.has('ward'));
  host.parentElement?.classList.toggle(
    'is-buffed',
    chips.some((c) => c.side === 'buff'),
  );
  host.parentElement?.classList.toggle(
    'is-debuffed',
    chips.some((c) => c.side === 'debuff'),
  );
}
