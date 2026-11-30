// Screenshots the one Dungeons loadout (Cards > Loadouts) and the banner lane (one row, then four
// ultimates within half a second) at 1920x1080 and 1280x720. Dev app on a profile:
// `BI_HIDDEN_WINDOW=1 BI_PROFILE=loadban npx electron-vite dev -- --remote-debugging-port=9481 --mute-audio`,
// then `node scripts/shoot-loadban.mjs [port] [outDir]`.
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '9481';
const out = process.argv[3] ?? 'C:/work/handoff/shots-loadban';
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

await page.evaluate(
  async ({ data, game }) => {
    const d = await import(data);
    const g = await import(game);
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
    s.clearedDungeons = ['mossy_cellar', 'ember_crypt'];
    const r = g.setActiveDungeon(s, content, 'mossy_cellar');
    if (r.ok) s = r.state;
    await window.api.writeSave(g.createSaveText(s, Date.now()));
  },
  { data: fsUrl('src/data/index.ts'), game: fsUrl('src/game/index.ts') },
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
console.log(
  'hub spots:',
  await page.evaluate(() =>
    [...document.querySelectorAll('.hub__spot')].map((n) => n.getAttribute('aria-label')),
  ),
);

const sizes = [
  [1920, 1080],
  [1280, 720],
];

// ---- Cards > Loadouts > Dungeons ----
for (const [w, h] of sizes) {
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate(() =>
    [...document.querySelectorAll('.hub__spot')]
      .find((n) => /Armoury/.test(n.getAttribute('aria-label') ?? ''))
      ?.click(),
  );
  await page.waitForTimeout(500);
  await page.evaluate(() =>
    [...document.querySelectorAll('.hub__menu button')]
      .find((b) => /Armoury/.test(b.textContent))
      ?.click(),
  );
  await page.waitForTimeout(1200);
  await page.evaluate(() =>
    [...document.querySelectorAll('.cp-tab')].find((b) => /Loadouts/.test(b.textContent))?.click(),
  );
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/loadouts-dungeons-${w}x${h}.png` });
  await page.evaluate(() => document.querySelector('.shell [data-key="back"], .vh-back')?.click());
}

// ---- the banner lane in the duel ----
await page.evaluate(() => {
  const spots = [...document.querySelectorAll('.hub__spot')];
  spots.find((n) => /Dungeon/.test(n.getAttribute('aria-label') ?? ''))?.click();
});
await page.waitForSelector('.du-card', { timeout: 15000 });
for (const [w, h] of sizes) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(1200);
  for (const count of [1, 4]) {
    await page.evaluate(
      async ({ sa, data, sp, count }) => {
        const S = await import(sa);
        const D = await import(data);
        const P = await import(sp);
        const content = D.loadContent();
        const host = document.querySelector('.ar.du');
        window.__att ??= S.createSpecialAttack(host);
        const hand = host.querySelector('.du-hand');
        const u = Number(hand.style.getPropertyValue('--card-n')) || 1;
        const dpr = window.devicePixelRatio || 1;
        const hb = host.getBoundingClientRect();
        const rel = (r) => ({ x: r.left - hb.left, y: r.top - hb.top, w: r.width, h: r.height });
        const foe = rel(host.querySelector('.du-foe').getBoundingClientRect());
        const cards = [...hand.querySelectorAll('.du-card, .bi-card')]
          .map((c) => c.closest('[data-card-id]') ?? c)
          .slice(0, 8);
        const items = [...host.querySelectorAll('.du-hand .bi-card__item [data-sprite]')];
        const ids = ['ember_squire', 'gilded_knight', 'quarry_smasher', 'hedge_acolyte'];
        const names = [
          ['Ember Squire', 'Emberbrand'],
          ['Gilded Knight', 'Shield Wall'],
          ['Quarry Smasher', 'Rockfall'],
          ['Hedge Acolyte', 'Mending Light'],
        ];
        void cards;
        const plays = [];
        for (let i = 0; i < count; i++) {
          const item = items[i % items.length];
          const card = content.cardById.get(ids[i]);
          const info = P.sprite(item.dataset.sprite);
          const img = new Image();
          img.src = info.url;
          await img.decode();
          plays.push({ item, card, img, i });
        }
        for (const { item, card, img, i } of plays) {
          window.__att.play({
            cardId: ids[i],
            kind: card.item?.kind ?? 'sword',
            element: card.element ?? 'fire',
            tier: card.tier,
            weapon: img,
            card: names[i][0],
            skill: names[i][1],
            line: 'A signature attack',
            foe,
            rest: rel(item.getBoundingClientRect()),
            u,
            dpr,
            calm: false,
            hooks: {
              dim: (on) => host.classList.toggle('is-special', on),
              card: () => {},
              foe: () => {},
              release: () => {},
              done: () => {},
            },
          });
          await new Promise((r) => setTimeout(r, 120));
        }
      },
      {
        sa: fsUrl('src/renderer/src/stage/specialAttack.ts'),
        data: fsUrl('src/data/index.ts'),
        sp: fsUrl('src/renderer/src/art/pixel/sprites.ts'),
        count,
      },
    );
    await page.waitForTimeout(count === 1 ? 500 : 150);
    await page.screenshot({
      path: `${out}/banner-${count === 1 ? 'lone' : 'combo'}-${w}x${h}.png`,
    });
    await page.waitForTimeout(4500);
  }
}
console.log('errors:', errors);
await browser.close();
