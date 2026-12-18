import { chromium } from '@playwright/test';

const [scene, out, extra = '', steps = '30', cam = ''] = process.argv.slice(2);
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 300));
});
await p.goto(
  `http://localhost:${process.env.PORT || 4173}/?test=1&seed=7&scene=${scene}&forceWebGL=1${extra}`,
);
await p.waitForFunction(() => window.__game && (window.__game.ready || window.__game.error !== null), null, {
  timeout: 120000,
});
console.log('error:', await p.evaluate(() => window.__game.error));
await p.evaluate(async (n) => {
  window.__game.step(n);
  await window.__game.frame();
  await window.__game.frame();
}, Number(steps));
if (cam) await p.evaluate((c) => window.__game.setCamera(c), cam);
console.log(
  JSON.stringify(
    await p.evaluate(() => {
      const s = window.__game.snapshot();
      return { dc: s.drawCalls, tri: s.triangles, enemies: s.enemies, player: s.player };
    }),
  ),
);
await p.screenshot({ path: out });
console.log([...new Set(errs)].slice(0, 8).join('\n'));
await b.close();
