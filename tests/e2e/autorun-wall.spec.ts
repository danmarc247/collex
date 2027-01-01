import { expect, test } from '@playwright/test';
import { bootTestMode } from './gameBoot';

test('a long floor click into a hub wall settles without restarting the run', async ({ page }) => {
  await bootTestMode(page, '/?test=1&seed=7&scene=hub&forceWebGL=1');
  const result = await page.evaluate(async () => {
    const game = window.__game;
    const start = game?.snapshot().player;
    if (!game || !start) throw new Error('missing player');
    game.setActions({ moveTo: { x: start.x + 120, z: start.z + 23, smooth: true } });
    game.step(600);
    const stop = game.snapshot().player;
    if (!stop) throw new Error('lost player');
    const samples = [];
    for (let i = 0; i < 60; i++) {
      game.step(1);
      const p = game.snapshot().player;
      samples.push([p?.x, p?.z, p?.state]);
    }
    await game.frame();
    return {
      travel: Math.hypot(stop.x - start.x, stop.z - start.z),
      samples,
      stop,
      flow: game.snapshot().flow,
    };
  });
  expect(result.flow).toBe('playing');
  expect(result.travel).toBeGreaterThan(1);
  expect(result.samples).toEqual(Array(60).fill([result.stop.x, result.stop.z, 'idle']));
});
