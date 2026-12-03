// Screenshots an arena duel and a raid fight (Rootstone Titan) mid-fight at 1920 x 1080 and
// 1280 x 720. Needs the dev app running hidden and muted on a profile:
// `BI_HIDDEN_WINDOW=1 BI_PROFILE=fightshots npx electron-vite dev -- --remote-debugging-port=9342 --mute-audio`, then
// `node scripts/shoot-fights.mjs [port] [outDir] [arenaSecs] [raidSecs]`. It replaces that profile's save
// (a mid-game team of four) and moves the page's clock into arena season 3.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '9342';
const out = process.argv[3] ?? 'shots-fights';
const arenaSecs = Number(process.argv[4] ?? 7);
const raidSecs = Number(process.argv[5] ?? 6);
mkdirSync(out, { recursive: true });
const fsUrl = (p) => `/@fs/${resolve(p).replaceAll(String.fromCharCode(92), '/')}`;
const browser = await chromium.connectOverCDP(`http://localhost:${port}`);
const page = browser
  .contexts()
  .flatMap((c) => c.pages())
  .find((p) => !p.url().startsWith('devtools'));
if (!page) throw new Error('No app window found');
await page.waitForSelector('.shell', { state: 'attached' });
const cdp = await page.context().newCDPSession(page);
const metrics = (w, h) =>
  cdp.send('Emulation.setDeviceMetricsOverride', {
    width: w,
    height: h,
    deviceScaleFactor: 1,
    mobile: false,
  });
const shot = async (name) => {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${out}/${name}.png`, Buffer.from(data, 'base64'));
  console.log('wrote', name);
};
const SEASON3 = Date.UTC(2026, 10, 23) + 28 * 86400000 + 9 * 86400000;
await page.addInitScript((target) => {
  const real = Date.now.bind(Date);
  const offset = target - real();
  Date.now = () => real() + offset;
}, SEASON3);
await metrics(1920, 1080);
await page.evaluate(
  async ({ data, game }) => {
    const d = await import(data);
    const g = await import(game);
    const content = d.loadContent();
    const s = g.createInitialState(content);
    for (const dg of content.dungeons) s.clearedDungeons.push(dg.id);
    const team = ['gilded_knight', 'golden_tilter', 'golden_sharpshot', 'golden_sage'];
    for (const id of team)
      s.cards.owned[id] = {
        ...g.newOwnedCard(content.cardById.get(id).tier),
        level: 70,
        stars: 3,
        skillOpen: true,
      };
    s.cards.loadouts.fighting.slots = team;
    s.cards.modes.arena.slots = team;
    s.cards.modes.raids.slots = team;
    s.starter.done = true;
    s.prestigeCount = Math.max(1, s.prestigeCount);
    s.arena.season = 2;
    s.arena.points = 1500;
    await window.api.writeSave(g.createSaveText(s, Date.now()));
  },
  { data: fsUrl('src/data/index.ts'), game: fsUrl('src/game/index.ts') },
);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('.shell', { state: 'attached' });
await page.waitForTimeout(2500);
for (let i = 0; i < 10; i++) {
  const btn = await page.$('.wb button');
  if (!btn) break;
  await btn.click().catch(() => {});
  await page.waitForTimeout(300);
}
const choose = page.getByRole('button', { name: 'Choose', exact: true });
for (let i = 0; i < 3 && (await choose.count()) > 0; i++) {
  await choose
    .first()
    .click()
    .catch(() => {});
  await page.waitForTimeout(800);
}
const open = async (building) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.click(`[data-building="${building}"]`, { force: true });
  await page.waitForTimeout(900);
};
for (const [w, h, tag] of [
  [1920, 1080, '1920'],
  [1280, 720, '1280'],
]) {
  await metrics(w, h);
  await page.waitForTimeout(600);
  await open('arena');
  await page.click('[data-key="arena-fight"]');
  await page.waitForTimeout(arenaSecs * 1000);
  await shot(`arena-duel-${tag}`);
  await page.click('[data-key="arena-skip"]').catch(() => {});
  await page.waitForTimeout(600);
  await page.click('.col-result__buttons button:nth-child(2)').catch(() => {});
  await open('raid_gate');
  await page.click('[data-key="raid-fight-rootstone_titan"]');
  await page.waitForTimeout(raidSecs * 1000);
  await shot(`raid-fight-${tag}`);
  await page.click('[data-key="raid-skip"]').catch(() => {});
  await page.waitForTimeout(600);
  await page.click('.rd-boss__buttons button:nth-child(3)').catch(() => {});
}
console.log('done');
await browser.close();
