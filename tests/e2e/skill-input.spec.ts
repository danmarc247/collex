import { expect, type Page, test } from '@playwright/test';
import { firstLaunch, waitForGame } from './gameBoot';

/* Collex-mnr8: keys 1-4 and clicks on the action dock never cast a skill. */

const slot = (page: Page, i: number) => page.getByTestId(`skill-slot-${i}`);

test('Digit1 casts the skill in slot 1 in the running game', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await firstLaunch(page, '/?forceWebGL=1&seed=7');
  await page.getByTestId('intro-loader').waitFor({ state: 'detached', timeout: 90_000 });
  await expect(page.locator('[data-testid="title-screen"]:not([hidden])')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('roster-create-0').click();
  await page.getByTestId('roster-create-confirm').click();
  await expect(page.locator('[data-testid="prologue-banner"]:not([hidden])')).toBeVisible({
    timeout: 120_000,
  });
  await page.getByTestId('zone-preload-overlay').waitFor({ state: 'hidden', timeout: 120_000 });
  await expect(slot(page, 0)).toHaveAttribute('data-empty', 'false');
  await expect(slot(page, 0)).toHaveAttribute('data-on-cooldown', 'false');
  await page.keyboard.press('Digit1');
  await expect(slot(page, 0)).toHaveAttribute('data-on-cooldown', 'true', { timeout: 20_000 });
});

test('a click on the dock casts that slot, and Space still belongs to the dodge afterwards', async ({
  page,
}) => {
  await page.goto('/?test=1&seed=7&scene=tenement&forceWebGL=1');
  await waitForGame(page, 90_000);
  await page.evaluate(() => window.__game?.frame());
  const before = await page.evaluate(() => window.__game?.snapshot().player?.energy);
  await slot(page, 0).hover();
  await expect(page.locator('.dock-skill-tip:visible')).toContainText(/Granted by .+/);
  await page.screenshot({ path: test.info().outputPath('skill-tooltip.png') });
  await slot(page, 0).click();
  await page.evaluate(() => window.__game?.frame());
  await expect(slot(page, 0)).toHaveAttribute('data-on-cooldown', 'true');
  expect(await page.evaluate(() => window.__game?.snapshot().player?.energy)).toBeLessThan(before ?? 0);
  // A focused button would be pressed again by Space, the dodge key.
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
});
