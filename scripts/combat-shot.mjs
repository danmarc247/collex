// Test-mode hunt: walks to the nearest enemy with click-to-move, attacks it, saves screenshots.
// Usage: node scripts/combat-shot.mjs <scene> <outDir> [rounds]
import { chromium } from '@playwright/test';

const [scene = 'tenement', out = '.', rounds = '8', extra = ''] = process.argv.slice(2);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
await page.goto(
  `http://localhost:${process.env.PORT || 4173}/?test=1&seed=7&scene=${scene}&forceWebGL=1${extra}`,
);
await page.waitForFunction(
  () => window.__game && (window.__game.ready || window.__game.error !== null),
  null,
  {
    timeout: 120000,
  },
);
for (let i = 0; i < Number(rounds); i++) {
  const snap = await page.evaluate(async () => {
    const g = window.__game;
    for (let n = 0; n < 40; n++) {
      const t = g.probe().enemy;
      if (!t || g.snapshot().flow !== 'playing') break;
      const far = t.dist > 2.2;
      g.setActions({ moveTo: far ? { x: t.x, z: t.z } : null, aimX: t.x, aimZ: t.z, attack: !far });
      g.step(6);
    }
    await g.frame();
    const s = g.snapshot();
    return {
      p: s.player,
      kills: s.kills,
      awake: s.awake,
      drops: s.drops,
      paint: s.paintCells,
      flow: s.flow,
      dc: s.drawCalls,
      tri: s.triangles,
      scrip: s.scrip,
      items: s.items,
    };
  });
  console.log(JSON.stringify(snap));
  await page.screenshot({ path: `${out}/${scene}-combat-${i}.png` });
}
console.log(errors.join('\n') || 'no page errors');
await browser.close();
