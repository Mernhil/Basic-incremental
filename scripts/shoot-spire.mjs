// Screenshots the Spire view (the tower, a fight in progress, a result) and the Heirloom Gate with its
// three doors open, at 1920 x 1080 and 1280 x 720. Needs the dev app running hidden and muted on a
// profile: `BI_HIDDEN_WINDOW=1 BI_PROFILE=spireshots npx electron-vite dev -- --remote-debugging-port=9343 --mute-audio`,
// then `node scripts/shoot-spire.mjs [port] [outDir]`. It replaces that profile's save.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '9343';
const out = process.argv[3] ?? 'shots-spire';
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
  await page.waitForTimeout(500);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${out}/${name}.png`, Buffer.from(data, 'base64'));
  console.log('wrote', name);
};

await metrics(1920, 1080);
await page.evaluate(
  async ({ data, game, best }) => {
    const d = await import(data);
    const g = await import(game);
    const content = d.loadContent();
    const s = g.createInitialState(content);
    for (const dg of content.dungeons) {
      s.clearedDungeons.push(dg.id);
      const p = (s.combat.floors[dg.id] ??= g.initialProgress());
      for (const t of ['normal', 'hard', 'nightmare'])
        p.tiers[t] = { floor: dg.floors, best: dg.floors, record: dg.floors };
    }
    const team = ['gilded_knight', 'golden_tilter', 'golden_sharpshot', 'golden_sage'];
    for (const id of team)
      s.cards.owned[id] = { ...g.newOwnedCard(content.cardById.get(id).tier), level: 70, stars: 3 };
    s.cards.loadouts.fighting.slots = team;
    s.cards.modes.spire.slots = team;
    s.starter.done = true;
    let st = s;
    for (let i = 0; i < 6 && g.starterUnlockDue(st, content); i++) {
      const pick = g.starterChoices(st, content)[0];
      const r = pick && g.claimStarter(st, content, pick.id);
      if (!r || !r.ok) break;
      st = r.state;
    }
    Object.assign(s, st);
    s.spire.best = best;
    s.resources['heirloom_scroll'] = new g.Decimal(23);
    s.cards.owned['solaris'] = { ...g.newOwnedCard('heirloom'), stars: 2 };
    await window.api.writeSave(g.createSaveText(s, Date.now()));
  },
  { data: fsUrl('src/data/index.ts'), game: fsUrl('src/game/index.ts'), best: 7 },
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
for (let i = 0; i < 8 && (await choose.count()) > 0; i++) {
  await choose
    .first()
    .click()
    .catch(() => {});
  await page.waitForTimeout(800);
}
await page.waitForTimeout(1200);
for (let i = 0; i < 8 && (await choose.count()) > 0; i++) {
  await choose
    .first()
    .click()
    .catch(() => {});
  await page.waitForTimeout(1000);
}
await page.evaluate(() => document.querySelector('.away button')?.click());

for (const [w, h, tag] of [
  [1920, 1080, '1920'],
  [1280, 720, '1280'],
]) {
  await metrics(w, h);
  if (tag === '1280') {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.shell', { state: 'attached' });
    await page.waitForTimeout(3000);
    await metrics(w, h);
  }
  await page.waitForTimeout(600);
  // the Spire: from the dungeon window's winding map
  await page
    .getByRole('button', { name: '← Hub' })
    .click({ timeout: 1500 })
    .catch(() => {});
  await page.waitForTimeout(700);
  await page.click('[data-building="dungeon_arch"]', { force: true });
  await page.waitForTimeout(900);
  await page.click('[data-key="panel-dungeons"]');
  await page.waitForTimeout(700);
  await shot(`dungeon-map-spire-plate-${tag}`);
  await page.click('[data-key="row-spire"]');
  await page.waitForTimeout(900);
  await shot(`spire-tower-${tag}`);
  if (process.env.PROBE)
    console.log(
      await page.evaluate(() => {
        const c = [];
        for (let e = document.querySelector('.spr'); e; e = e.parentElement)
          c.push(
            e.className.toString().slice(0, 30) +
              ' y=' +
              Math.round(e.getBoundingClientRect().y) +
              ' st=' +
              e.scrollTop,
          );
        return c.slice(0, 7).join(' | ');
      }),
    );
  if (tag === '1920') {
    await page.click('[data-key="spire-fight-8"]');
    await page.waitForTimeout(3500);
    await shot('spire-fight-1920');
    await page.click('[data-key="spire-skip"]').catch(() => {});
    await page.waitForTimeout(900);
    await shot('spire-result-1920');
  } else {
    await page.click('[data-key="spire-fight-8"]');
    await page.waitForTimeout(3500);
    await shot('spire-fight-1280');
  }
  // the Heirloom Gate: closed, then its three doors open (the Spire view closes, then the dungeon)
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '← Hub' }).click();
  await page.waitForTimeout(700);
  await page.click('[data-building="portal"]', { force: true });
  await page.waitForTimeout(900);
  await page.click('[data-door="heirloom_gate"] .sm-door__pic');
  await page.waitForTimeout(600);
  await shot(`gate-closed-${tag}`);
  // at 1280 the doors are still open from the 1920 pass: the button is then disabled
  await page
    .click('[data-door="heirloom_gate"] .sm-pull:not(.sm-pull--ten)', { timeout: 2500 })
    .catch(() => {});
  await page.waitForTimeout(900);
  await page.evaluate(() =>
    document.querySelector('.sm-doorpick')?.scrollIntoView({ block: 'center' }),
  );
  await shot(`gate-three-doors-${tag}`);
}
console.log('done');
await browser.close();
