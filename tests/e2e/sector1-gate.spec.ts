import { expect, test } from '@playwright/test';
import { deployFirstZone } from './deployFirstZone';
import { waitForGame } from './gameBoot';

test('the gate of Outpost-04 starts a real Sector I zone and keeps the locked ones shut', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&seed=7&scene=hub&forceWebGL=1');
  await waitForGame(page);
  // Cosmetic filters can hide every button while leaving the health and energy rails intact.
  await page.addStyleTag({ content: '.ad-slot, .ad-row { display: none !important }' });
  await deployFirstZone(page);
  const dock = page.getByTestId('action-dock');
  await expect(page.getByTestId('dock-hp')).toBeVisible();
  await expect(page.getByTestId('dock-energy')).toBeVisible();
  await expect(dock.locator('[data-action-glyph="attack"]')).toBeVisible();
  await expect(dock.locator('[data-action-glyph="dodge"]')).toBeVisible();
  for (let i = 0; i < 4; i++) await expect(page.getByTestId(`skill-slot-${i}`)).toBeVisible();
  await expect(page.getByTestId('hotbar-skills-btn')).toBeVisible();
  expect(errors).toEqual([]);
});
