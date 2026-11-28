// Screenshots the fight rework in the running dev app: a dungeon fight mid-ability (a tank that
// guards and a healer, damage reduction in the card tip, effect words over the cards) and a boss
// fight. It replaces the dev save, so use a profile:
// `BI_HIDDEN_WINDOW=1 BI_PROFILE=fight npx electron-vite dev -- --remote-debugging-port=9481 --mute-audio`,
// then `node scripts/shoot-fight.mjs [port] [outDir]`.
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '9481';
const out = process.argv[3] ?? 'design/shots/fight';
mkdirSync(out, { recursive: true });
const fsUrl = (p) => `/@fs/${resolve(p).split('\\').join('/')}`;
const browser = await chromium.connectOverCDP(`http://localhost:${port}`);
const page = browser
  .contexts()
  .flatMap((c) => c.pages())
  .find((p) => !p.url().startsWith('devtools'));
if (!page) throw new Error('No app window found');
await page.waitForSelector('.shell');
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

const setup = async (floor) => {
  await page.evaluate(
    async ({ data, game, dev, floor }) => {
      const d = await import(data);
      const g = await import(game);
      const cheats = await import(dev);
      const content = d.loadContent();
      let s = g.createInitialState(content);
      const claimed = g.claimStarter(s, content, content.starters.base[0]);
      if (claimed.ok) s = claimed.state;
      const team = ['gilded_knight', 'ember_squire', 'hedge_acolyte', 'quarry_smasher'];
      for (const id of team) {
        const card = content.cardById.get(id);
        s.cards.owned[id] = { ...g.newOwnedCard(card.tier), skillOpen: true, level: 20 };
      }
      s.cards.loadouts.fighting = { slots: [team[1], team[0], team[3], team[2]] };
      const r = g.setActiveDungeon(s, content, 'mossy_cellar');
      if (r.ok) s = r.state;
      const placed = cheats.devSetFloor(s, content, 'mossy_cellar', floor);
      if (placed.ok) s = placed.state;
      await window.api.writeSave(g.createSaveText(s, Date.now()));
    },
    {
      data: fsUrl('src/data/index.ts'),
      game: fsUrl('src/game/index.ts'),
      dev: fsUrl('src/game/dev.ts'),
      floor,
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
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.evaluate(() => document.querySelector('.hub__spot[aria-label="Dungeon"]')?.click());
  await page.waitForSelector('.du-card', { timeout: 15000 }).catch(async () => {
    await page.screenshot({ path: 'C:/work/handoff/shots-fight/fail.png' });
    throw new Error('no duel');
  });
};

await setup(3);
// wait until an effect word shows over a card: an ability is mid-way
await page
  .waitForFunction(
    () =>
      Array.from(document.querySelectorAll('.du-card__effects')).some((n) => n.textContent?.trim()),
    undefined,
    { timeout: 90000 },
  )
  .catch(() => console.log('no effect word seen'));
await page.screenshot({ path: `${out}/dungeon-fight-mid-ability.png` });
const card = await page.$('.du-card');
if (card) {
  await card.hover().catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/dungeon-fight-card-tip.png` });
}

await setup(10);
await page.waitForTimeout(8000);
await page.screenshot({ path: `${out}/boss-fight.png` });
console.log('errors', errors);
await browser.close();
