import { expect, test } from '@playwright/test';
import { bootTestMode } from './gameBoot';

test('seed 7 hub starts at consoles and advances the quartermaster on fixed steps', async ({ page }) => {
  const errors = await bootTestMode(page, '/?test=1&seed=7&scene=hub&forceWebGL=1');
  const [before, after] = await page.evaluate(async () => {
    const game = window.__game;
    if (!game) throw Error('missing game hooks');
    const start = game.snapshot();
    game.step(9500);
    const walk = game.snapshot();
    await game.frame();
    return [start, walk] as const;
  });
  expect(before.npcs?.filter((n) => n.callsign).map((n) => [n.id, n.x, n.z, n.state])).toEqual([
    ['quartermaster', 16.5, 14, 'idle_console'],
    ['optics_tech', 29, 27, 'idle_console'],
    ['telemetry_archivist', 9, 15.5, 'idle_console'],
  ]);
  expect(after.npcs?.find((n) => n.id === 'quartermaster')).toMatchObject({
    state: 'walk',
    x: 21.5,
    z: 14,
  });
  const funds = await page.evaluate(async () => {
    const game = window.__game;
    if (!game) throw Error('missing game hooks');
    const station = game.probe().stations.find((s) => s.kind === 'merchant');
    if (!station) throw Error('no merchant');
    game.setActions({ commands: [{ type: 'grant_currencies', scrip: 1000 }] });
    game.step(1);
    for (let i = 0; i < 60; i++) {
      const target = game.probe().stations.find((s) => s.kind === 'merchant');
      if (target && target.dist < 2.8) break;
      game.setActions({ moveTo: { x: station.x, z: station.z } });
      game.step(5);
    }
    game.setActions({ moveTo: null, interact: true });
    await game.frame();
    return game.snapshot().scrip;
  });
  // Pell can deliver the arrival transmission before opening the shop.
  if (await page.evaluate(() => window.__game?.probe().openStation !== 'merchant')) {
    await page.keyboard.press('Escape');
    await page.evaluate(async () => {
      const game = window.__game;
      if (!game) throw Error('missing game hooks');
      game.setActions({ interact: false });
      await game.frame();
      if (game.probe().openStation !== 'merchant') {
        game.setActions({ interact: true });
        await game.frame();
      }
    });
  }
  await expect(page.getByTestId('station-panel')).toBeVisible();
  expect(
    await page.evaluate(() => window.__game?.snapshot().npcs?.find((n) => n.id === 'quartermaster')?.x),
  ).toBeGreaterThan(16.5);
  await page.getByTestId('buy-merchant-0').click();
  await page.evaluate(() => window.__game?.frame());
  expect(await page.evaluate(() => window.__game?.snapshot().scrip)).toBeLessThan(funds);
  expect(errors).toEqual([]);
});
