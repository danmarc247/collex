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
  await deployFirstZone(page);
  expect(errors).toEqual([]);
});
