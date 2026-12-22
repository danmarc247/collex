import { expect, test } from '@playwright/test';
import { attachErrorCollectors, waitForGame } from './gameBoot';

test('TRAVEL closes the tactical map, walks toward a pin and stops when the map reopens', async ({
  page,
}) => {
  const errors = attachErrorCollectors(page);
  await page.goto('/?test=1&forceWebGL=1&scene=reference&seed=7');
  await waitForGame(page);
  const x = () => page.evaluate(() => window.__game?.snapshot().player?.x ?? 0);
  await page.evaluate(async () => window.__game?.frame());
  const start = await x();
  await page.keyboard.press('KeyM');
  const map = page.getByTestId('minimap-overlay');
  await expect(map).toBeVisible();
  await page.getByTestId('minimap-zoom-out').click();
  const box = await page.getByTestId('minimap-overlay-canvas').boundingBox();
  if (!box) throw Error('map not visible');
  await page.mouse.click(box.x + box.width * 0.88, box.y + box.height / 2);
  const travel = page.getByTestId('minimap-travel');
  await expect(travel).toBeEnabled();
  await travel.click();
  await expect(map).toBeHidden();
  await page.evaluate(async () => {
    window.__game?.step(10);
    await window.__game?.frame();
  });
  expect(await x()).toBeGreaterThan(start + 0.3);
  await page.keyboard.press('KeyM');
  await expect(map).toBeVisible();
  await page.keyboard.press('KeyM');
  await expect(map).toBeHidden();
  await page.evaluate(() => window.__game?.step(25));
  const stopped = await x();
  await page.evaluate(() => window.__game?.step(40));
  expect(await x()).toBeCloseTo(stopped, 2);
  expect(stopped).toBeLessThan(start + 4);
  expect(errors).toEqual([]);
});
