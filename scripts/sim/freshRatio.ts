import { matchup } from './matchups';
import { loadContent } from '../../src/data';
import { levelCap } from '../../src/game';
import type { RankTier } from '../../src/data';
const content = loadContent();
const T: RankTier[] = ['wood', 'bronze', 'silver', 'gold', 'prismatic', 'mythic', 'heirloom'];
const f = (n: number) => n.toFixed(2);
console.log('| step | Lv1 | Lv cap/4 | Lv cap/2 | Lv cap | (vs lower ★5 at its cap) |');
for (let i = 1; i < T.length; i++) {
  const hi = T[i]!,
    lo = T[i - 1]!;
  const lc = levelCap(content, { tier: lo, stars: 5 });
  const hc = levelCap(content, { tier: hi, stars: 1 });
  const row = [1, Math.round(hc / 4), Math.round(hc / 2), hc].map((l) => {
    const r = matchup({ tier: hi, stars: 1, level: l }, { tier: lo, stars: 5, level: lc });
    return `${f(r.ratio)} (${Math.round(r.winA * 100)}%)`;
  });
  console.log(`| ${hi} vs ${lo} | ${row.join(' | ')} |`);
}
