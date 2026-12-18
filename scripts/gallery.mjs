// Captures the README gallery into docs/screenshots. Needs `npm run build` and a preview server
// on port 4173. Usage: node scripts/gallery.mjs [quality]   (quality: low | mid | high)
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const quality = process.argv[2] ?? 'mid';
const out = 'docs/screenshots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

async function open(scene, seed = 7) {
  const page = await context.newPage();
  await page.goto(
    `http://localhost:${process.env.PORT || 4173}/?test=1&seed=${seed}&scene=${scene}&forceWebGL=1&quality=${quality}`,
  );
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    {
      timeout: 180000,
    },
  );
  const error = await page.evaluate(() => window.__game.error);
  if (error) throw new Error(`${scene}: ${error}`);
  return page;
}
const settle = (page, n = 3) =>
  page.evaluate(async (k) => {
    for (let i = 0; i < k; i++) await window.__game.frame();
  }, n);
const shot = async (page, name) => {
  await settle(page);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 84 });
  console.log(
    name,
    JSON.stringify(
      await page.evaluate(() => {
        const s = window.__game.snapshot();
        return { drawCalls: s.drawCalls, triangles: s.triangles, kills: s.kills };
      }),
    ),
  );
};
const hunt = (page, rounds) =>
  page.evaluate(async (r) => {
    const g = window.__game;
    for (let n = 0; n < r; n++) {
      const t = g.probe().enemy;
      if (!t || g.snapshot().flow !== 'playing') break;
      const far = t.dist > 2.2;
      g.setActions({ moveTo: far ? { x: t.x, z: t.z } : null, aimX: t.x, aimZ: t.z, attack: !far });
      g.step(6);
    }
    g.setActions({ moveTo: null, attack: false });
  }, rounds);
const walkTo = (page, kind) =>
  page.evaluate(async (k) => {
    const g = window.__game;
    const target = g.probe().stations.find((s) => s.kind === k);
    for (let n = 0; n < 240; n++) {
      const m = g.probe().stations.find((s) => s.kind === k);
      if (!m || m.dist < 1.6) break;
      g.setActions({ moveTo: { x: target.x, z: target.z } });
      g.step(6);
    }
    g.setActions({ moveTo: null });
  }, kind);

// Hub and its stations.
let page = await open('hub');
await page.evaluate(() => window.__game.step(60));
await shot(page, 'hub');
for (const kind of ['merchant', 'vending', 'proptable', 'gate']) {
  await walkTo(page, kind);
  await page.evaluate(async () => {
    window.__game.setActions({ interact: true });
    await window.__game.frame();
  });
  await shot(page, `hub-${kind}`);
  await page.keyboard.press('Escape');
}
await page.close();

// Sectors: arrival, a fight, the aftermath.
for (const scene of ['tenement', 'foundry', 'stacks']) {
  page = await open(scene);
  await page.evaluate(() => window.__game.step(90));
  await shot(page, `${scene}-arrival`);
  await hunt(page, 60);
  await shot(page, `${scene}-fight`);
  await hunt(page, 90);
  await shot(page, `${scene}-aftermath`);
  if (scene === 'tenement') {
    await page.keyboard.press('KeyI');
    await page.evaluate(() => window.__game.setCamera('top'));
    await shot(page, 'tenement-top');
    await page.evaluate(() => window.__game.setCamera('low'));
    await shot(page, 'tenement-low');
  }
  await page.close();
}

// Reference scene, three fixed cameras.
page = await open('reference');
for (const cam of ['hero', 'top', 'low']) {
  await page.evaluate((c) => window.__game.setCamera(c), cam);
  await shot(page, `reference-${cam}`);
}
await page.close();
await browser.close();
