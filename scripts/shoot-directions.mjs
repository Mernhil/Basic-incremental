// Screenshots card directions (DESIGN.md Every card has a direction) in the running dev app: the
// Cards page with the direction filter and two staffs side by side, the weapon panel of the Gold
// Staff, the Loadouts tab's team bonuses and the dungeon's Weapon tab, at 1920x1080 and 1280x720.
// It replaces the dev save, so use a profile:
// `BI_HIDDEN_WINDOW=1 BI_PROFILE=dirshots npx electron-vite dev -- --remote-debugging-port=9477 --mute-audio`,
// then `node scripts/shoot-directions.mjs [port] [outDir]`.
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '9477';
const out = process.argv[3] ?? 'design/directions';
mkdirSync(out, { recursive: true });
const fsUrl = (p) => `/@fs/${resolve(p).replace(/\\/g, '/')}`;
const browser = await chromium.connectOverCDP(`http://localhost:${port}`);
const page = browser
  .contexts()
  .flatMap((c) => c.pages())
  .find((p) => !p.url().startsWith('devtools'));
if (!page) throw new Error('No app window found');
await page.waitForSelector('.shell');

const GOLD_STAFF = 'golden_sage';
const SILVER_STAFF = 'silver_mage';
await page.evaluate(
  async ({ data, game, team, staffs }) => {
    const d = await import(data);
    const g = await import(game);
    const content = d.loadContent();
    let s = g.createInitialState(content);
    const base = ['wood', 'bronze', 'silver', 'gold', 'prismatic'];
    for (const card of content.cards) {
      if (card.job !== 'fighting' || !base.includes(card.tier)) continue;
      s.cards.owned[card.id] = { ...g.newOwnedCard(card.tier), skillOpen: true, level: 12 };
    }
    // the two staffs are the highest level, so the Level sort puts them side by side
    for (const id of staffs) s.cards.owned[id].level = 20;
    s.cards.loadouts.fighting = { slots: team };
    s.starter.done = true;
    const r = g.setActiveDungeon(s, content, 'mossy_cellar');
    if (r.ok) s = r.state;
    await window.api.writeSave(g.createSaveText(s, Date.now()));
  },
  {
    data: fsUrl('src/data/index.ts'),
    game: fsUrl('src/game/index.ts'),
    // two Shielders in front (the direction bonus), the two staffs at the back
    staffs: [GOLD_STAFF, SILVER_STAFF],
    team: [SILVER_STAFF, 'golden_tilter', 'bronze_forgehand', GOLD_STAFF],
  },
);
await page.reload();
await page.waitForSelector('.shell');
// Welcome back deals in after the hub: wait for it, then collect
await page.waitForTimeout(3000);
const collect = page.getByRole('button', { name: 'Collect', exact: true });
for (let i = 0; i < 5 && (await collect.count()) > 0; i++) {
  await collect
    .first()
    .click()
    .catch(() => {});
  await page.waitForTimeout(800);
}
await page.evaluate(() =>
  document.querySelectorAll('audio,video').forEach((m) => {
    m.muted = true;
  }),
);
const mute = page.locator('.snd-mute');
if ((await mute.count()) > 0 && (await mute.getAttribute('aria-pressed')) !== 'true')
  await mute.click();
await page.addStyleTag({ content: '.st-toasts{display:none!important}' });

const cdp = await page.context().newCDPSession(page);
const open = async (building, pick) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // a DOM click: the hub pans under the pointer, so a pointer click never settles
  await page.evaluate((b) => document.querySelector(`[data-building="${b}"]`)?.click(), building);
  await page.waitForTimeout(600);
  // a building with two rooms asks which one
  if (pick)
    await page
      .getByText(pick)
      .first()
      .click({ timeout: 5000 })
      .catch(() => console.log('no', pick));
  await page.waitForTimeout(1200);
};
const click = (sel) => page.click(sel, { timeout: 5000 }).catch(() => console.log('no', sel));

const SIZES = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
];
for (const size of SIZES) {
  const tag = `${size.width}x${size.height}`;
  const shot = async (name) => {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`${out}/${name}-${tag}.png`, Buffer.from(data, 'base64'));
  };
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    ...size,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await page.waitForTimeout(800);
  // back to the hub from whatever the last size left open
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  const hub = page.getByRole('button', { name: '← Hub' });
  if ((await hub.count()) > 0) {
    await hub
      .first()
      .click({ timeout: 5000 })
      .catch(() => console.log('no way back to the hub'));
    await page.waitForTimeout(1200);
  }

  await open('armoury', 'Armoury: cards and loadouts');
  // the whole collection with the direction filter
  await click(`[data-key="tile-${GOLD_STAFF}"]`);
  await page.waitForTimeout(900);
  await shot('cards-filter');
  // two staffs side by side: a Buffer and a Shielder of one weapon type
  await page.selectOption('[data-key="sort"]', 'level').catch(() => console.log('no sort'));
  await page.waitForTimeout(900);
  await shot('cards-two-staffs');
  // the staffs side by side: fighting cards, sorted by weapon type is not a sort, so pick the two
  // Buffer and Shielder chips in turn and shoot each staff's detail
  await click('[data-key="dir-buffer"]');
  await page.waitForTimeout(900);
  await shot('cards-filter-buffer');
  await click('[data-key="dir-buffer"]');
  await page.waitForTimeout(600);
  await click(`[data-key="tile-${SILVER_STAFF}"]`);
  await page.waitForTimeout(900);
  await shot('cards-silver-staff');
  await click(`[data-key="tile-${GOLD_STAFF}"]`);
  await page.waitForTimeout(900);
  await shot('cards-gold-staff');
  // the Cards detail scrolled to the attacks
  await page.evaluate(() =>
    document.querySelector('.cp-detail .wst-rows')?.scrollIntoView({ block: 'center' }),
  );
  await page.waitForTimeout(600);
  await shot('cards-gold-staff-attacks');

  // the Loadouts tab: the two staffs stand in the team, with the team bonuses
  const loadouts = page.getByRole('tab', { name: /Loadouts/ }).first();
  if ((await loadouts.count()) > 0) {
    await loadouts.click().catch(() => undefined);
    await page.waitForTimeout(1200);
    await shot('loadouts-team');
    const collection = page.getByRole('tab', { name: /Collection/ }).first();
    await collection.click().catch(() => undefined);
    await page.waitForTimeout(600);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  // the dungeon's Weapon tab
  await open('dungeon_arch').catch(() => console.log('no dungeon arch'));
  const weaponTab = page.getByRole('button', { name: 'Weapon', exact: true }).first();
  if ((await weaponTab.count()) > 0) {
    await weaponTab.click().catch(() => undefined);
    await page.waitForTimeout(900);
    const tab = page.getByRole('tab', { name: /Golden Staff/ }).first();
    if ((await tab.count()) > 0) await tab.click().catch(() => undefined);
    await page.waitForTimeout(900);
    await shot('dungeon-weapon-panel');
    // the attacks: the skill of its direction, the weapon's ultimate and the passive line
    await page.evaluate(() =>
      document.querySelector('.wp--drawer .wst-rows')?.scrollIntoView({ block: 'center' }),
    );
    await page.waitForTimeout(600);
    await shot('dungeon-weapon-panel-attacks');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
}
const errors = await page.evaluate(() => document.querySelectorAll('.error, .crash').length);
console.log(JSON.stringify({ errors }));
await browser.close();
