// Screenshots T6 factions (DESIGN.md T6 cards belong to factions) in the running dev app: a T6 card
// with its direction and faction lines on the Cards page, its weapon panel, and the Loadouts tab's
// Team synergy box with a faction bonus, at 1920x1080 and 1280x720. It replaces the dev save, so
// use a profile:
// `BI_HIDDEN_WINDOW=1 BI_PROFILE=facshots npx electron-vite dev -- --remote-debugging-port=9478 --mute-audio`,
// then `node scripts/shoot-factions.mjs [port] [outDir]`.
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '9478';
const out = process.argv[3] ?? 'design/factions';
mkdirSync(out, { recursive: true });
const fsUrl = (p) => `/@fs/${resolve(p).replace(/\\/g, '/')}`;
const browser = await chromium.connectOverCDP(`http://localhost:${port}`);
const page = browser
  .contexts()
  .flatMap((c) => c.pages())
  .find((p) => !p.url().startsWith('devtools'));
if (!page) throw new Error('No app window found');
await page.waitForSelector('.shell');

const HERO = 'tide_oracle';
const VILLAIN = 'murk_warlock';
await page.evaluate(
  async ({ data, game, team }) => {
    const d = await import(data);
    const g = await import(game);
    const content = d.loadContent();
    let s = g.createInitialState(content);
    for (const card of content.cards) {
      if (card.job !== 'fighting' || card.tier !== 'mythic' || card.starterArt) continue;
      s.cards.owned[card.id] = { ...g.newOwnedCard(card.tier), skillOpen: true, level: 12 };
    }
    // the team's cards are the highest level, so the Level sort puts them first
    for (const id of team) s.cards.owned[id].level = 20;
    s.cards.loadouts.fighting = { slots: team };
    s.starter.done = true;
    const r = g.setActiveDungeon(s, content, 'mossy_cellar');
    if (r.ok) s = r.state;
    await window.api.writeSave(g.createSaveText(s, Date.now()));
  },
  {
    data: fsUrl('src/data/index.ts'),
    game: fsUrl('src/game/index.ts'),
    // two Leviathan cards (hero and villain staff) and two Wildwood cards: two faction bonuses
    team: ['stonegrove', HERO, VILLAIN, 'runeboulder'],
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
  await page.selectOption('[data-key="sort"]', 'level').catch(() => console.log('no sort'));
  await page.waitForTimeout(900);
  // a hero T6 card: the direction and faction lines on the card, the chips of the weapon panel
  await click(`[data-key="tile-${HERO}"]`);
  await page.waitForTimeout(900);
  await shot('cards-t6-hero');
  // the weapon panel's chip row: direction, trait and faction
  await page.evaluate(() =>
    document.querySelector('.cp-detail .wst-chips')?.scrollIntoView({ block: 'center' }),
  );
  await page.waitForTimeout(600);
  await shot('cards-t6-hero-chips');
  await page.evaluate(() =>
    document.querySelector('.cp-detail .wst-rows')?.scrollIntoView({ block: 'center' }),
  );
  await page.waitForTimeout(600);
  await shot('cards-t6-hero-attacks');
  // its villain twin of the same faction and weapon: the other way round
  await click(`[data-key="tile-${VILLAIN}"]`);
  await page.waitForTimeout(900);
  await shot('cards-t6-villain');
  await page.evaluate(() =>
    document.querySelector('.cp-detail .wst-rows')?.scrollIntoView({ block: 'center' }),
  );
  await page.waitForTimeout(600);
  await shot('cards-t6-villain-attacks');

  // the Loadouts tab: the Team synergy box with the faction bonuses
  const loadouts = page.getByRole('tab', { name: /Loadouts/ }).first();
  if ((await loadouts.count()) > 0) {
    await loadouts.click().catch(() => undefined);
    await page.waitForTimeout(1200);
    await shot('loadouts-team-synergy');
    await page.evaluate(() =>
      document.querySelector('.cp-synergy')?.scrollIntoView({ block: 'center' }),
    );
    await page.waitForTimeout(600);
    await shot('loadouts-team-synergy-box');
    const collection = page.getByRole('tab', { name: /Collection/ }).first();
    await collection.click().catch(() => undefined);
    await page.waitForTimeout(600);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
}
const errors = await page.evaluate(() => document.querySelectorAll('.error, .crash').length);
console.log(JSON.stringify({ errors }));
await browser.close();
