import { expect, test } from '@playwright/test';
import { attachErrorCollectors, firstLaunch } from './gameBoot';

test('REVIEW plays a fresh character with no roster, settings or save access', async ({ page }) => {
  const errors = attachErrorCollectors(page);
  await page.addInitScript(() => {
    const hits: string[] = [];
    Object.assign(window, { reviewAccess: hits });
    for (const name of ['getItem', 'setItem', 'removeItem', 'clear'] as const) {
      const method = Storage.prototype[name];
      Object.defineProperty(Storage.prototype, name, {
        value: function (this: Storage, ...args: string[]) {
          if (args[0]?.startsWith('collex') || name === 'clear') hits.push(`${name} ${args[0]}`);
          return Reflect.apply(method, this, args);
        },
      });
    }
    const open = indexedDB.open;
    indexedDB.open = function (...args) {
      hits.push(`open ${args[0]}`);
      return Reflect.apply(open, this, args);
    };
  });
  await firstLaunch(page, '/?debug=1&review=talk&forceWebGL=1&save=1');
  await expect(page.getByTestId('review-banner')).toContainText('SAVING OFF');
  await expect(page.locator('.place-name')).toContainText(/OUTPOST-04|PROJECTION SANCTUARY/i, {
    timeout: 60000,
  });
  await page.keyboard.press('KeyB');
  await expect(page.getByTestId('story-dialog')).toBeVisible({ timeout: 30000 });
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  expect(await page.evaluate(() => Reflect.get(window, 'reviewAccess'))).toEqual([]);
  expect(errors).toEqual([]);
});
