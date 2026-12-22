import { expect, test } from '@playwright/test';
import { bootTestMode } from './gameBoot';

test('a fast test profile clears its burst after one minute plus one slice rotation', async ({ page }) => {
  const errors = await bootTestMode(page, '/?test=1&seed=7&scene=reference&forceWebGL=1&paintDecay=fast');
  const cells = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw Error('missing game hooks');
    g.setActions({ commands: [{ type: 'paint_burst', count: 3 }] });
    await g.frame();
    const written = g.snapshot().paintCells;
    g.step(3599);
    const early = g.snapshot().paintCells;
    g.step(59);
    await g.frame();
    return [written, early, g.snapshot().paintCells];
  });
  expect(cells[0]).toBeGreaterThan(0);
  expect(cells[1]).toBe(cells[0]);
  expect(cells[2]).toBe(0);
  expect(errors).toEqual([]);
});
