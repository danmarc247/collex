import { expect, test } from '@playwright/test';

test('the gate of Outpost-04 starts a real Sector I zone and keeps the locked ones shut', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?test=1&seed=7&scene=hub&forceWebGL=1');
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    { timeout: 60_000 },
  );
  const open = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('no hooks');
    const gate = g.probe().stations.find((s) => s.kind === 'gate');
    if (!gate) throw new Error('no gate');
    for (let n = 0; n < 300; n++) {
      const now = g.probe().stations.find((s) => s.kind === 'gate');
      if (!now || now.dist < 1.6) break;
      g.setActions({ moveTo: { x: gate.x, z: gate.z } });
      g.step(6);
    }
    g.setActions({ moveTo: null, interact: true });
    await g.frame();
    g.setActions({ interact: false });
    await g.frame();
    return g.probe().openStation;
  });
  expect(open).toBe('gate');

  await expect(page.getByTestId('gate-zone-corroded_noir')).toBeEnabled();
  await expect(page.getByTestId('gate-zone-subdeck_media')).toBeDisabled();
  await expect(page.getByTestId('gate-zone-cyanotype_vault')).toBeDisabled();
  await expect(page.getByTestId('gate-hub-hub_foundry')).toBeDisabled();

  await page.getByTestId('gate-zone-corroded_noir').click();
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          await window.__game?.frame();
          const s = window.__game?.snapshot();
          return [s?.scene, s?.depth];
        }),
      { timeout: 60_000 },
    )
    .toEqual(['tenement', 1]);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();
  expect(errors).toEqual([]);
});
