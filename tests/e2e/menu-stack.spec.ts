import { expect, test } from '@playwright/test';
import { bootTestMode, firstLaunch } from './gameBoot';
import { idb, oldSave } from './savedCharacter';

test('keyboard navigation dismisses one screen and releases pointer input to the game', async ({ page }) => {
  const errors = await bootTestMode(page, '/?test=1&forceWebGL=1&scene=hub&seed=7');
  const root = page.getByTestId('hud-root');
  const scrim = page.getByTestId('dlg-backdrop');
  const frame = () => page.evaluate(() => window.__game?.frame());
  await page.keyboard.press('Escape');
  await frame();
  await expect(root).toHaveAttribute('data-menu-stack', 'pause');
  await expect(scrim).toHaveCSS(
    'background-color',
    /^(rgba\(0, 0, 0, 0\.72\)|color\(srgb 0 0 0 \/ 0\.72\))$/,
  );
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

test('the real-time loop polls a standard controller while gameplay is paused', async ({ page }) => {
  test.setTimeout(150000);
  await firstLaunch(page);
  await page.getByTestId('title-roster').waitFor({ timeout: 60000 });
  await idb(page, 'collex.save.v1', oldSave());
  await page.reload();
  const start = page.getByTestId('roster-select-0');
  await expect(start).toHaveAttribute('data-autosave', 'saved', { timeout: 60000 });
  await start.click();
  await expect(page.getByTestId('dock-level')).toBeVisible({ timeout: 60000 });
  await expect(page.getByTestId('zone-preload-overlay')).toBeHidden({ timeout: 60000 });
  await page.keyboard.press('Escape');
  const resume = page.getByTestId('pause-resume');
  await expect(resume).toBeFocused({ timeout: 15000 });
  const press = (index: number) =>
    page.evaluate(async (button) => {
      const pad = {
        mapping: 'standard',
        connected: true,
        axes: [0, 0],
        buttons: Array.from({ length: 16 }, (_, i) => ({
          pressed: i === button,
          value: i === button ? 1 : 0,
        })),
      };
      Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
      await new Promise(requestAnimationFrame);
      for (const b of pad.buttons) {
        b.pressed = false;
        b.value = 0;
      }
      await new Promise(requestAnimationFrame);
    }, index);
  const settings = page.getByTestId('pause-settings');
  await press(13);
  await expect(settings).toBeFocused();
  await press(0);
  await expect(page.getByTestId('options-tab-display')).toBeFocused();
  await press(1);
  await expect(settings).toBeFocused();
  await press(1);
  const pause = page.getByTestId('pause-screen');
  // Controller Back closes the dialog immediately. The discrete display transition
  // can finish several software-rendered frames later on a busy CI runner.
  await expect(pause).toHaveJSProperty('hidden', true);
  await expect(pause).toHaveCSS('pointer-events', 'none');
  await expect(pause).toBeHidden({ timeout: 15000 });
});
