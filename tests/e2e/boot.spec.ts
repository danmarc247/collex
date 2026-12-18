import { expect, type Page, test } from '@playwright/test';

const URL = '/?test=1&seed=7&scene=reference&forceWebGL=1';

async function boot(page: Page, url: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__game && (window.__game.ready || window.__game.error !== null));
  return errors;
}

test('boots on the WebGL 2 fallback without errors', async ({ page }) => {
  const errors = await boot(page, URL);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();
  expect(errors).toEqual([]);
  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(snap).toMatchObject({ seed: 7, tick: 0, scene: 'reference', backend: 'webgl2' });
});

test('snapshot and screenshot match the goldens after 60 steps', async ({ page }) => {
  await boot(page, URL);
  await page.evaluate(async () => {
    window.__game?.setActions({ moveX: 1, moveZ: 0 });
    window.__game?.step(59);
    await window.__game?.frame();
  });
  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(JSON.stringify(snap, null, 2)).toMatchSnapshot('reference-60.json');
  await expect(page).toHaveScreenshot('reference-hero.png');
});

test('fixed cameras render and two fresh pages agree', async ({ page, context }) => {
  await boot(page, URL);
  const other = await context.newPage();
  await boot(other, URL);
  for (const p of [page, other]) {
    await p.evaluate(async () => {
      window.__game?.step(30);
      await window.__game?.setCamera('top');
    });
  }
  const [a, b] = await Promise.all([page, other].map((p) => p.evaluate(() => window.__game?.snapshot())));
  expect(a).toEqual(b);
  await expect(page).toHaveScreenshot('reference-top.png');
  await page.evaluate(() => window.__game?.setCamera('low'));
  await expect(page).toHaveScreenshot('reference-low.png');
});

test('initializes WebGPU when the environment offers it', async ({ page }) => {
  const hasGpu = await page.evaluate(async () => {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return gpu ? (await gpu.requestAdapter()) !== null : false;
  });
  test.skip(!hasGpu, 'no WebGPU adapter in this environment');
  await boot(page, '/?test=1&seed=7&scene=reference');
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();
  expect(await page.evaluate(() => window.__game?.snapshot().backend)).toBe('webgpu');
});
