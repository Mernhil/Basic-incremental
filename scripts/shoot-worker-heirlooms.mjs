// Screenshots the Details panel's mastery rows with the worker Heirloom reward (DESIGN.md: worker
// Heirlooms are earned by gem mastery) at 1920 x 1080 and 1280 x 720: one gem earned, the rest on
// the way. Needs the dev app running hidden and muted on a profile of its own:
// `BI_HIDDEN_WINDOW=1 BI_PROFILE=wmast npx electron-vite dev -- --remote-debugging-port=9344 --mute-audio`,
// then `node scripts/shoot-worker-heirlooms.mjs [port] [outDir]`. It replaces that profile's save.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '9344';
const out = process.argv[3] ?? 'shots-wmast';
mkdirSync(out, { recursive: true });
const fsUrl = (p) => `/@fs/${resolve(p).replaceAll(String.fromCharCode(92), '/')}`;
const browser = await chromium.connectOverCDP(`http://localhost:${port}`);
const page = browser
  .contexts()
  .flatMap((c) => c.pages())
  .find((p) => !p.url().startsWith('devtools'));
if (!page) throw new Error('No app window found');
await page.waitForSelector('.shell', { state: 'attached', timeout: 120000 });
const cdp = await page.context().newCDPSession(page);
const metrics = (w, h) =>
  cdp.send('Emulation.setDeviceMetricsOverride', {
    width: w,
    height: h,
    deviceScaleFactor: 1,
    mobile: false,
  });
const shot = async (name) => {
  await page.waitForTimeout(500);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${out}/${name}.png`, Buffer.from(data, 'base64'));
  console.log('wrote', name);
};

await metrics(1920, 1080);
await page.evaluate(
  async ({ data, game }) => {
    const d = await import(data);
    const g = await import(game);
    const content = d.loadContent();
    const s = g.createInitialState(content);
    s.starter.done = true;
    for (const dg of content.dungeons) s.clearedDungeons.push(dg.id);
    // how far each gem is to its top tier: Oak done, the rest on the way
    const part = {
      oak_gem: 1.2,
      copper_gem: 0.62,
      ironbark_gem: 0.31,
      iron_gem: 0.12,
      moonwillow_gem: 0.03,
      grotto_gem: 0,
    };
    for (const [gem, f] of Object.entries(part)) {
      const top = g.gemThresholds(content, gem).at(-1);
      s.mastery.harvested[gem] = top.mul(f);
    }
    g.settleMastery(s, content);
    await window.api.writeSave(g.createSaveText(s, Date.now()));
  },
  { data: fsUrl('src/data/index.ts'), game: fsUrl('src/game/index.ts') },
);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.shell', { state: 'attached', timeout: 120000 });
await page.waitForTimeout(2500);
await page.evaluate(() => document.querySelector('.away button')?.click());
for (const [w, h, tag] of [
  [1920, 1080, '1920'],
  [1280, 720, '1280'],
]) {
  await metrics(w, h);
  await page.waitForTimeout(600);
  await page.click('.shell-details');
  await page.waitForSelector('.details__body .details-row', { state: 'attached', timeout: 120000 });
  await shot(`mastery-reward-${tag}`);
  await page.keyboard.press('Escape');
}
await browser.close();
