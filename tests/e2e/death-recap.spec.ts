import { expect, test } from '@playwright/test';

test('Die and redeploy: the screen names the cause and the game goes on', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto('/?test=1&seed=7&scene=tenement&forceWebGL=1');
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    {
      timeout: 90_000,
    },
  );
  // Burns to death by the rules of the simulation, without a command that kills.
  const died = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('no hooks');
    for (let i = 0; i < 200; i++) {
      g.setActions({ commands: [{ type: 'apply_ailment', ailment: 'burn', amount: 100 }] });
      g.step(30);
      await g.frame();
      if (document.querySelector('[data-testid=dead-screen]:not([hidden])')) return true;
    }
    return false;
  });
  expect(died).toBe(true);
  const recap = page.getByTestId('death-recap');
  await expect(recap).toContainText('Killed by BURN');
  await expect(recap).toContainText('every dodge puts out part of the fire');
  const redeploy = page.getByTestId('death-respawn');
  await expect(redeploy).toBeInViewport({ ratio: 1 });
  await redeploy.click();
  await page.evaluate(async () => {
    for (let i = 0; i < 3; i++) await window.__game?.frame();
  });
  await expect(page.getByTestId('dead-screen')).toBeHidden();
  const flow = await page.evaluate(() => JSON.stringify(window.__game?.snapshot()));
  expect(flow).not.toContain('"flow":"dead"');
  expect(errors).toEqual([]);
});
