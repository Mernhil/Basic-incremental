// Screenshots Abilities read at a glance and combine: the Loadouts tab (tags, combos, team bonus) and
// the weapon panel's one-line moves with effect icons, at 1920x1080 and 1280x720. Replaces the dev
// save: `BI_HIDDEN_WINDOW=1 BI_PROFILE=combo npx electron-vite dev -- --remote-debugging-port=9473 --mute-audio`,
// then `node scripts/shoot-combo.mjs [port] [outDir]`.
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '9473';
const out = process.argv[3] ?? 'design/combo';
mkdirSync(out, { recursive: true });
const fsUrl = (p) => `/@fs/${resolve(p).replaceAll('\\', '/')}`;
const browser = await chromium.connectOverCDP(`http://localhost:${port}`);
const page = browser
  .contexts()
  .flatMap((c) => c.pages())
  .find((p) => !p.url().startsWith('devtools'));
if (!page) throw new Error('No app window found');
await page.waitForSelector('.shell');
const TEAM = ['prism_paladin', 'shadow_reaver', 'grave_hammerer', 'hex_warlock'];
const STAFF = 'kaleido_weaver';
const WOOD_STAFF = 'hedge_acolyte';
await page.evaluate(
  async ({ data, game, team, extra }) => {
    const d = await import(data);
    const g = await import(game);
    const content = d.loadContent();
    let s = g.createInitialState(content);
    for (const id of [...team, ...extra]) {
      const card = content.cardById.get(id);
      s.cards.owned[id] = { ...g.newOwnedCard(card.tier), skillOpen: true, level: 20 };
    }
    s.cards.loadouts.fighting = { slots: team };
    const r = g.setActiveDungeon(s, content, 'mossy_cellar');
    if (r.ok) s = r.state;
    s.starter = { done: true, skippable: true };
    s.stats.playTimeMs = 24_300;
    await window.api.writeSave(g.createSaveText(s, Date.now()));
  },
  {
    data: fsUrl('src/data/index.ts'),
    game: fsUrl('src/game/index.ts'),
    team: TEAM,
    extra: [STAFF, WOOD_STAFF],
  },
);
await page.reload();
await page.waitForSelector('.shell');
for (let i = 0; i < 20; i++) {
  const btn = await page.$('.wb button, .away button');
  if (!btn) break;
  await btn.click().catch(() => {});
  await page.waitForTimeout(300);
}
await page.addStyleTag({ content: '.st-toasts{display:none!important}' });
const sizes = [
  [1920, 1080],
  [1280, 720],
];
for (const [w, h] of sizes) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(800);
  const domClick = (sel) =>
    page.evaluate((q) => {
      const e = document.querySelector(q);
      if (e) e.click();
      return Boolean(e);
    }, sel);
  if (!(await page.$('.cp-tab'))) {
    console.log('armoury', await domClick('[data-building="armoury"]'));
    await page.waitForTimeout(500);
    console.log('cards', await domClick('[data-open="cards"]'));
  }
  await page.waitForTimeout(1200);
  for (const id of [TEAM[0], WOOD_STAFF]) {
    await page
      .locator('button', { hasText: 'Collection' })
      .first()
      .click()
      .catch(() => {});
    await page.waitForTimeout(500);
    const tile = await page.$(`[data-key="tile-${id}"]`);
    if (tile) {
      await tile.click();
      await page.waitForTimeout(900);
      await page.evaluate(() =>
        document.querySelector('.wst-rows')?.scrollIntoView({ block: 'center' }),
      );
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${out}/cards-${id}-${w}x${h}.png` });
    } else console.log('missing tile', id);
  }
  await page.locator('button', { hasText: 'Loadouts' }).first().click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/loadouts-${w}x${h}.png` });
  await page.evaluate(() =>
    document.querySelector('.cp-synergy')?.scrollIntoView({ block: 'end' }),
  );
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/loadouts-synergy-${w}x${h}.png` });
  const syn = await page.evaluate(() => document.querySelector('.cp-synergy')?.textContent ?? null);
  console.log(w, h, syn);
}
await browser.close();
