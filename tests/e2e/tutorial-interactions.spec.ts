import { expect, type Page, test } from '@playwright/test';

const HUB_URL = '/?test=1&seed=7&scene=hub&forceWebGL=1';
const TENEMENT_URL = '/?test=1&seed=7&scene=tenement&forceWebGL=1';

function attachErrorCollectors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

async function bootTestMode(page: Page, url: string): Promise<string[]> {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url);
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    { timeout: 60_000 },
  );
  return errors;
}

test('Beat 1 & 2 E2E: movement and dodge-dash interactions advance player position and energy deterministically', async ({
  page,
}) => {
  const errors = await bootTestMode(page, TENEMENT_URL);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();

  const initial = await page.evaluate(() => window.__game?.snapshot());
  expect(initial).toMatchObject({ seed: 7, scene: 'tenement', backend: 'webgl2', flow: 'playing' });
  expect(initial?.player).not.toBeNull();

  // Beat 1: Move K-04 across the floor
  const afterMove = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    g.setActions({ moveX: 1, moveZ: 0 });
    g.step(45);
    await g.frame();
    return g.snapshot();
  });

  expect(afterMove.player).not.toBeNull();
  const movedDist = Math.hypot(
    (afterMove.player?.x ?? 0) - (initial?.player?.x ?? 0),
    (afterMove.player?.z ?? 0) - (initial?.player?.z ?? 0),
  );
  expect(movedDist).toBeGreaterThan(0.5);
  expect(afterMove.tick).toBe((initial?.tick ?? 0) + 46);

  // Beat 2: Trigger dodge-dash and confirm energy/state transition
  const afterDash = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    g.setActions({ moveX: 1, moveZ: 0, dodge: true });
    g.step(4);
    await g.frame();
    return g.snapshot();
  });

  expect(afterDash.player).not.toBeNull();
  expect(afterDash.tick).toBe(afterMove.tick + 5);
  const dashChangedStateOrEnergy =
    afterDash.player?.state === 'dodge' ||
    (afterDash.player?.energy ?? 100) < (afterMove.player?.energy ?? 100);
  expect(dashChangedStateOrEnergy).toBe(true);

  expect(errors).toEqual([]);
});

test('Beat 3 E2E: combat targeting and attack stepping run cleanly against live enemies', async ({
  page,
}) => {
  const errors = await bootTestMode(page, TENEMENT_URL);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();

  const probe = await page.evaluate(() => window.__game?.probe());
  expect(probe).toBeDefined();
  expect(probe?.enemy).not.toBeNull();

  const beforeSnap = await page.evaluate(() => window.__game?.snapshot());
  const afterCombat = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    const target = g.probe().enemy;
    if (target) {
      g.setActions({
        moveTo: { x: target.x, z: target.z },
        aimX: target.x,
        aimZ: target.z,
        attack: true,
      });
    } else {
      g.setActions({ attack: true });
    }
    g.step(90);
    await g.frame();
    return g.snapshot();
  });

  expect(afterCombat.tick).toBe((beforeSnap?.tick ?? 0) + 91);
  expect(afterCombat.player).not.toBeNull();
  expect(afterCombat.scene).toBe('tenement');
  await expect(page.getByTestId('hud-root')).toBeVisible();

  expect(errors).toEqual([]);
});

test('Beat 4 E2E: inventory / gear overlay opens and closes cleanly from the HUD', async ({ page }) => {
  const errors = await bootTestMode(page, HUB_URL);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();

  await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    g.step(5);
    await g.frame();
  });

  const hudRoot = page.getByTestId('hud-root');
  await expect(hudRoot).toBeVisible();
  await expect(hudRoot).toHaveAttribute('data-overlay', 'none');

  // Open Inventory / Gear overlay via the HUD hotbar button
  const gearButton = page.locator('.hotbar button', { hasText: 'GEAR' });
  await expect(gearButton).toBeVisible();
  await gearButton.click();

  await expect(hudRoot).toHaveAttribute('data-overlay', 'inventory');
  await expect(page.getByTestId('inv-rig-meta')).toBeVisible();

  // Close Inventory / Gear overlay cleanly via unified Escape routing
  await page.keyboard.press('Escape');
  await expect(hudRoot).toHaveAttribute('data-overlay', 'none');

  expect(errors).toEqual([]);
});

test('Hub Transition E2E: Outpost-04 Hub readiness, station panels, and calibration briefing open cleanly', async ({
  page,
}) => {
  const errors = await bootTestMode(page, HUB_URL);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();

  await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    g.step(5);
    await g.frame();
  });

  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(snap).toMatchObject({ seed: 7, scene: 'hub', backend: 'webgl2', flow: 'playing' });
  await expect(page.getByTestId('hud-player-level')).toHaveText('LV 01');

  // Verify Outpost-04 stations are present in probe()
  const probe = await page.evaluate(() => window.__game?.probe());
  expect(probe?.stations.length).toBeGreaterThan(0);

  // Open Dr. Maren Solis Calibration Bench via Hub shortcut (KeyC)
  await page.keyboard.press('KeyC');
  const calibrationPanel = page.getByTestId('calibration-bench-panel');
  await expect(calibrationPanel).toBeVisible();
  await expect(page.getByTestId('calibration-greeting')).toBeVisible();
  await expect(page.getByTestId('calibration-unit-level')).toBeVisible();

  // Close Calibration Bench cleanly
  await page.getByTestId('calibration-close-btn').click();
  await expect(calibrationPanel).toBeHidden();

  expect(errors).toEqual([]);
});
