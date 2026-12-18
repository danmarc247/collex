// Drives the real (non-test) game with keyboard and mouse and saves screenshots.
// Usage: node scripts/playtest.mjs <scene> <outDir> [quality]
import { chromium } from '@playwright/test';

const [scene = 'hub', out = '.', extra = ''] = process.argv.slice(2);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 240));
});
await page.goto(`http://localhost:${process.env.PORT || 4173}/?seed=7&scene=${scene}&forceWebGL=1${extra}`);
await page.getByTestId('title-start').waitFor({ timeout: 120000 });
await page.screenshot({ path: `${out}/${scene}-0-title.png` });
await page.getByTestId('title-start').click();
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/${scene}-1-start.png` });
await page.mouse.move(900, 300);
for (const key of ['KeyW', 'KeyD', 'KeyS']) {
  await page.keyboard.down(key);
  await page.mouse.down();
  await page.waitForTimeout(2500);
  await page.mouse.up();
  await page.keyboard.up(key);
}
await page.keyboard.press('Space');
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/${scene}-2-moved.png` });
await page.keyboard.press('KeyI');
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/${scene}-3-inventory.png` });
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/${scene}-4-pause.png` });
console.log([...new Set(errors)].slice(0, 12).join('\n') || 'no console errors or warnings');
await browser.close();
