import { expect, test } from '@playwright/test';
import { bootTestMode } from './gameBoot';

test('keyboard navigation dismisses one screen and releases pointer input to the game', async ({ page }) => {
  const errors = await bootTestMode(page, '/?test=1&forceWebGL=1&scene=hub&seed=7');
  const root = page.getByTestId('hud-root');
  const scrim = page.getByTestId('dlg-backdrop');
  const frame = () => page.evaluate(() => window.__game?.frame());
  await page.keyboard.press('Escape');
  await frame();
  await expect(root).toHaveAttribute('data-menu-stack', 'pause');
  await expect(scrim).toHaveCSS('background-color', 'rgba(0, 0, 0, 0.72)');
  await expect(page.getByTestId('pause-resume')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  const opener = page.getByTestId('pause-settings');
  await expect(opener).toBeFocused();
  await expect(opener).toHaveCSS('outline-color', 'rgb(24, 224, 208)');
  await expect(opener).toHaveCSS('outline-width', '2px');
  await expect(opener).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(root).toHaveAttribute('data-menu-stack', 'pause settings');
  const first = page.getByTestId('options-tab-display');
  await expect(first).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByTestId('settings-close')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await page.keyboard.down('Escape');
  for (let i = 0; i < 5; i++) await page.keyboard.down('Escape');
  await page.keyboard.up('Escape');
  await frame();
  await expect(root).toHaveAttribute('data-menu-stack', 'pause');
  await expect(opener).toBeFocused();
  await page.keyboard.press('Escape');
  await frame();
  await expect(root).toHaveAttribute('data-menu-stack', '');
  await expect(scrim).toBeHidden();
  expect(await page.evaluate(() => window.__game?.snapshot().flow)).toBe('playing');
  expect(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.tagName)).toBe(
    'CANVAS',
  );
  expect(errors).toEqual([]);
});
