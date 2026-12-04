// Screenshots a raid fight mid-fight (Rootstone Titan) and an arena duel at 1920x1080 and 1280x720. Run like shoot-arena.mjs.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '9342';
const out = process.argv[3] ?? 'shots-010';
const saveFile = process.argv[4];
mkdirSync(out, { recursive: true });
const fsUrl = (p) => `/@fs/${resolve(p).replaceAll('\\', '/')}`;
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
  await page.waitForTimeout(400);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${out}/${name}.png`, Buffer.from(data, 'base64'));
  console.log('wrote', name);
};

// the page's clock: season 3 of the arena (the second week), so the shop shows four Heirlooms
const SEASON3 = Date.UTC(2026, 10, 23) + 28 * 86400000 + 9 * 86400000;
await page.addInitScript((target) => {
  const real = Date.now.bind(Date);
  const offset = target - real();
  Date.now = () => real() + offset;
}, SEASON3);

const saveText = saveFile
  ? (() => {
      const raw = JSON.parse(readFileSync(saveFile, 'utf8'));
      raw.state.summon.dailyClaimedDay = null; // the sim's clock is not a calendar day
      return JSON.stringify(raw);
    })()
  : null;
await metrics(1920, 1080);
await page.evaluate(
  async ({ data, game, text }) => {
    const d = await import(data);
    const g = await import(game);
    const content = d.loadContent();
    let s;
    if (text) s = g.readSave(text, content).state;
    else {
      s = g.createInitialState(content);
      for (const dg of content.dungeons) s.clearedDungeons.push(dg.id);
      const team = ['gilded_knight', 'golden_tilter', 'golden_sharpshot', 'golden_sage'];
      for (const id of team)
        s.cards.owned[id] = {
          ...g.newOwnedCard(content.cardById.get(id).tier),
          level: 70,
          stars: 3,
        };
      s.cards.loadouts.fighting.slots = team;
      s.cards.modes.raids.slots = team;
    }
    s.starter.done = true;
    if (!s.clearedDungeons.includes('frostspire_vault')) s.clearedDungeons.push('frostspire_vault');
    s.prestigeCount = Math.max(1, s.prestigeCount);
    // dev cheats: coins to buy with, a ladder position and a finished season waiting
    s.arena.coins = 1240;
    s.arena.raidCoins = { tide_queen: 860, ember_tyrant: 300 };
    s.arena.season = 2;
    s.arena.points = 1500;
    s.arena.wins = 12;
    s.raids.used = {};
    s.arena.losses = 5;
    s.arena.raidBest = { tide_queen: 0.55 };
    await window.api.writeSave(g.createSaveText(s, Date.now()));
  },
  { data: fsUrl('src/data/index.ts'), game: fsUrl('src/game/index.ts'), text: saveText },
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

// a starter pick that waits (the sim player has cleared dungeons on Nightmare): take the first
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
  await open('raid_gate');
  await page.click('[data-key="raid-tab"]');
  await page.waitForTimeout(400);
  await page.click('[data-key="raid-fight-rootstone_titan"]');
  for (const [i, ms] of [4500, 3500, 4000].entries()) {
    await page.waitForTimeout(ms);
    await shot(`raid-fight-${tag}-${i + 1}`);
  }
  await page.click('[data-key="raid-skip"]').catch(() => {});
  await page.waitForTimeout(800);
  await shot(`raid-result-${tag}`);
  await open('arena');
  await page.click('[data-key="arena-tab"]').catch(() => {});
  await page.click('[data-key="arena-fight"]', { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(4000);
  await shot(`arena-fight-${tag}`);
  await page.click('[data-key="arena-skip"]').catch(() => {});
}
console.log('done');
await browser.close();
