import type { RawContent } from './index';

/**
 * Feature switches (DESIGN.md Cosmetics, "Glamour paused"). `features.json` holds one flag per
 * paused feature; a paused feature is hidden, not deleted, so its code and its saved data stay and
 * it comes back by flipping the flag.
 *
 * While `glamour` is off, every reward that paid Glamour Scrolls pays Summon Scrolls of the same
 * amount instead (1 Glamour Scroll = 1 Summon Scroll; a reward that paid both pays the sum on the
 * Summon line), the quests and the Starlight shop line that point at the gates are left out, and
 * the gates keep their data (they are only hidden by the screens). Owned Glamour Scrolls stay in
 * the save.
 */

const GLAMOUR = 'glamour_scroll';
const SUMMON = 'summon_scroll';

/** Files whose Glamour prices stay: the gates themselves and the scroll lumps (read in code). */
const KEPT_KEYS: readonly string[] = ['portals', 'resources', 'scrolls', 'features'];

type Entry = Record<string, unknown>;

const isEntry = (v: unknown): v is Entry => !!v && typeof v === 'object' && !Array.isArray(v);

const clean = (n: number): string => String(Math.round(n * 1e6) / 1e6);

const add = (a: unknown, b: unknown): string => clean(Number(a) + Number(b));

/** Folds a Glamour reward entry into the Summon one (or renames it when there is none). */
function mergeInto(summon: Entry, glamour: Entry): void {
  if (Array.isArray(summon['amounts']) && Array.isArray(glamour['amounts'])) {
    summon['amounts'] = summon['amounts'].map((a, i) =>
      add(a, (glamour['amounts'] as unknown[])[i]),
    );
  } else if ('amount' in summon && 'amount' in glamour) {
    summon['amount'] = add(summon['amount'], glamour['amount']);
  }
}

/** A deep copy of `value` with every reward list's Glamour entries paid as Summon Scrolls. */
function redirect(value: unknown): unknown {
  if (Array.isArray(value)) {
    const items = value.map(redirect);
    if (!items.some((v) => isEntry(v) && v['resource'] === GLAMOUR)) return items;
    const out: unknown[] = [];
    const summon = items.find((v) => isEntry(v) && v['resource'] === SUMMON);
    for (const v of items) {
      if (!isEntry(v) || v['resource'] !== GLAMOUR) out.push(v);
      else if (summon) mergeInto(summon as Entry, v);
      else out.push({ ...v, resource: SUMMON });
    }
    return out;
  }
  if (isEntry(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redirect(v)]));
  }
  return value;
}

/**
 * The raw content as the game reads it: with `features.glamour` off, Glamour rewards become Summon
 * rewards and the Starlight shop's Glamour line is dropped (the quests that point at the gates carry `feature: glamour` and are left out of `content.quests`); with it on, the content is returned as it is.
 */
export function pauseGlamour(raw: RawContent): RawContent {
  const features = raw.features as { glamour?: boolean } | undefined;
  if (features?.glamour !== false) return raw;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    out[key] = KEPT_KEYS.includes(key) ? value : redirect(value);
  }
  const achievements = out['achievements'];
  if (isEntry(achievements) && Array.isArray(achievements['shardShop'])) {
    achievements['shardShop'] = achievements['shardShop'].filter(
      (i) => !(isEntry(i) && isEntry(i['reward']) && i['reward']['resource'] === GLAMOUR),
    );
  }
  return out as RawContent;
}
