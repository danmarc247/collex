import { expect, test } from '@playwright/test';

test('the first start shows the notice before the game, the second start does not', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/?forceWebGL=1');
  const notice = page.getByTestId('flash-notice');
  await expect(notice).toBeVisible();
  // Nothing was drawn yet: no loader, and no renderer has touched the canvas.
  await expect(page.locator('.intro-loader')).toHaveCount(0);
  expect(await page.locator('#game').getAttribute('data-engine')).toBeNull();
  await page.getByTestId('flash-notice-confirm').click();
  await expect(page.getByTestId('title-roster')).toBeVisible({ timeout: 90_000 });

  await page.reload();
  await expect(page.getByTestId('title-roster')).toBeVisible({ timeout: 90_000 });
  await expect(notice).toHaveCount(0);
});

test('test mode never shows the notice', async ({ page }) => {
  await page.goto('/?test=1&seed=7&scene=reference&forceWebGL=1');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 90_000 });
  await expect(page.getByTestId('flash-notice')).toHaveCount(0);
});
