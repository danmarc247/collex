import { expect, type Page, test } from '@playwright/test';

/* Collex-abl1: any uncaught error or rejected promise during play ended the session with the crash screen. */

async function boot(page: Page): Promise<void> {
  await page.goto('/?test=1&seed=7&scene=tenement&forceWebGL=1');
  await page.waitForFunction(() => window.__game?.ready || window.__game?.error, null, { timeout: 90_000 });
}

test('a rejected promise and a stray error during play are counted, not fatal', async ({ page }) => {
  await boot(page);
  await page.evaluate(async () => {
    void Promise.reject(new Error('blocked storage'));
    setTimeout(() => {
      throw new Error('failed sound');
    });
    await new Promise((r) => setTimeout(r, 200));
  });
  await expect(page.locator('#overlay')).toBeHidden();
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();
  expect(await page.evaluate(() => window.__game?.faults)).toBe(2);
  const tick = await page.evaluate(async () => {
    await window.__game?.frame();
    return window.__game?.snapshot().tick;
  });
  expect(tick).toBe(1);
});

test('an error before the game is ready still shows the crash screen', async ({ page }) => {
  await page.addInitScript(() => {
    window.addEventListener('DOMContentLoaded', () => {
      void Promise.reject(new Error('early fault'));
    });
  });
  await page.goto('/?test=1&seed=7&scene=tenement&forceWebGL=1');
  await expect(page.locator('#overlay')).toBeVisible({ timeout: 60_000 });
  expect(await page.evaluate(() => window.__game?.error)).toContain('early fault');
});

test('a game loop that fails during play still shows the crash screen', async ({ page }) => {
  await page.goto('/?forceWebGL=1&seed=7');
  await page.getByTestId('intro-loader').waitFor({ state: 'detached', timeout: 90_000 });
  await expect(page.locator('#overlay')).toBeHidden();
  // The loop reads the gamepads and the page visibility every frame; break the one it needs on the title too.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => {
        throw new Error('loop fault');
      },
    });
  });
  await expect(page.locator('#overlay')).toBeVisible({ timeout: 30_000 });
});
