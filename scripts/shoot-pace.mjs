// Screenshots the recommended power (DESIGN.md Pacing in days, with walls) on the dungeon map's stage
// panel and in the fight header, at 1280 x 720 and 1920 x 1080. It replaces the dev save, so use a profile:
// `BI_HIDDEN_WINDOW=1 BI_PROFILE=pace npx electron-vite dev -- --remote-debugging-port=9475 --mute-audio`,
// then `node scripts/shoot-pace.mjs [port] [outDir]`.
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '9475';
const out = process.argv[3] ?? 'design/pace';
mkdirSync(out, { recursive: true });
const fsUrl = (p) => `/@fs/${resolve(p).replaceAll('\\', '/')}`;
const browser = await chromium.connectOverCDP(`http://localhost:${port}`);
const page = browser
  .contexts()
  .flatMap((c) => c.pages())
  .find((p) => !p.url().startsWith('devtools'));
if (!page) throw new Error('No app window found');
await page.waitForSelector('[data-open="cards"]', { state: 'attached' });
await page.evaluate(
  async ({ data, game }) => {
    const d = await import(data);
    const g = await import(game);
    const content = d.loadContent();
    let s = g.createInitialState(content);
    const picked = g.claimStarter(s, content, 'geodefall');
    if (picked.ok) s = picked.state;
    const team = ['geodefall', 'silver_mage', 'bronze_hunter', 'hedge_acolyte'];
    for (const id of team.slice(1)) {
      const card = content.cardById.get(id);
      s.cards.owned[id] = { ...g.newOwnedCard(card.tier), skillOpen: true, level: 25 };
    }
    s.cards.loadouts.fighting = { slots: team };
    s.clearedDungeons = ['mossy_cellar'];
    const r = g.setActiveDungeon(s, content, 'ember_crypt');
    if (r.ok) s = r.state;
    await window.api.writeSave(g.createSaveText(s, Date.now()));
  },
  { data: fsUrl('src/data/index.ts'), game: fsUrl('src/game/index.ts') },
);
await page.reload();
await page.waitForSelector('[data-open="cards"]', { state: 'attached' });
for (let i = 0; i < 20; i++) {
  const btn = await page.$('.wb button, .away button');
  if (!btn) break;
  await btn.click().catch(() => {});
  await page.waitForTimeout(300);
}
await page.addStyleTag({ content: '.st-toasts{display:none!important}' });
for (const [w, h] of [
  [1920, 1080],
  [1280, 720],
]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(900);
  await page.evaluate(() => document.querySelector('[data-building="dungeon_arch"]')?.click());
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${w}-fight-header.png` });
  await page.evaluate(() => document.querySelector('[data-key="panel-dungeons"]')?.click());
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${w}-stage-panel.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}
console.log('done');
process.exit(0);
