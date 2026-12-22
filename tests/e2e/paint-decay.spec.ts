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

test('changing floor paint in Gameplay takes effect on entering the hub', async ({ page }) => {
  const errors = await bootTestMode(page, '/?test=1&seed=7&scene=reference&forceWebGL=1');
  const frame = () => page.evaluate(() => window.__game?.frame());
  await page.keyboard.press('Escape');
  await frame();
  await page.getByTestId('pause-settings').click();
  await page.getByTestId('options-tab-gameplay').click();
  const paint = page.getByTestId('set-paintDecay');
  await expect(paint).toHaveValue('off');
  await paint.selectOption('fast');
  await page.getByTestId('settings-close').click();
  await page.getByTestId('pause-resume').click();
  const counts = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw Error('missing game hooks');
    const burst = () => {
      g.setActions({ commands: [{ type: 'paint_burst', count: 3 }] });
      g.step(1);
      const written = g.snapshot().paintCells;
      g.step(3660);
      return [written, g.snapshot().paintCells] as const;
    };
    const before = burst();
    g.setActions({ commands: [{ type: 'travel', to: 'hub' }] });
    await g.frame();
    const scene = g.snapshot().scene;
    const after = burst();
    return { before, after, scene };
  });
  expect(counts.before[0]).toBeGreaterThan(0);
  expect(counts.before[1]).toBe(counts.before[0]);
  expect(counts.scene).toBe('hub');
  expect(counts.after[0]).toBeGreaterThan(0);
  expect(counts.after[1]).toBe(0);
  expect(errors).toEqual([]);
});
