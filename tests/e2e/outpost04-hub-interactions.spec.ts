import { expect, type Page, test } from '@playwright/test';
import { attachErrorCollectors, waitForGame } from './gameBoot';

const OUTPOST04_HUB_URL = '/?test=1&seed=7&forceWebGL=1&scene=hub';

async function bootOutpost04Hub(page: Page): Promise<string[]> {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(OUTPOST04_HUB_URL);
  await waitForGame(page);
  await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    g.step(10);
    await g.frame();
  });
  return errors;
}

async function captureAndVerifyNonBlack(page: Page, outPath: string): Promise<void> {
  const pngBuffer = await page.screenshot({ path: outPath });
  expect(pngBuffer.byteLength).toBeGreaterThan(8_000);

  const b64 = pngBuffer.toString('base64');
  const nonBlackRatio = await page.evaluate(async (data) => {
    const res = await fetch(`data:image/png;base64,${data}`);
    const blob = await res.blob();
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext('2d');
    if (!ctx) return 0;
    ctx.drawImage(bmp, 0, 0);
    const { data: px } = ctx.getImageData(0, 0, c.width, c.height);
    let lit = 0;
    const total = c.width * c.height;
    for (let i = 0; i < px.length; i += 4) {
      if ((px[i] ?? 0) > 10 || (px[i + 1] ?? 0) > 10 || (px[i + 2] ?? 0) > 10) lit++;
    }
    return total > 0 ? lit / total : 0;
  }, b64);

  expect(nonBlackRatio).toBeGreaterThan(0.05);
}

test('Outpost-04 Hub boots cleanly with place header, LV 01 badge, hub stations, and live screenshot', async ({
  page,
}, testInfo) => {
  const errors = await bootOutpost04Hub(page);

  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(snap).toMatchObject({
    seed: 7,
    scene: 'hub',
    backend: 'webgl2',
    flow: 'playing',
  });
  expect(snap?.player).not.toBeNull();

  // Verify Outpost-04 / Projection Sanctuary place header and LV 01 badge
  const placeName = page.locator('.place-name');
  await expect(placeName).toBeVisible();
  await expect(placeName).toContainText(/OUTPOST-04|PROJECTION SANCTUARY/i);

  const levelBadge = page.getByTestId('dock-level');
  await expect(levelBadge).toBeVisible();
  await expect(levelBadge).toHaveText('LV01');

  // Verify window.__game.probe().stations exposes Outpost-04 hub stations
  const probe = await page.evaluate(() => window.__game?.probe());
  expect(probe).toBeDefined();
  const stationKinds = (probe?.stations ?? []).map((s) => s.kind);
  expect(stationKinds.length).toBeGreaterThanOrEqual(4);
  expect(stationKinds).toContain('merchant');
  expect(stationKinds).toContain('gaffer');
  expect(stationKinds).toContain('supervisor');
  expect(stationKinds.some((k) => k === 'exit' || k === 'gate' || k === 'stash')).toBe(true);

  // Capture verified live Outpost-04 screenshot
  await captureAndVerifyNonBlack(page, testInfo.outputPath('live_outpost04_verified.png'));

  expect(errors).toEqual([]);
});

test('Outpost-04 Calibration Bench opens via Dr. Maren Solis station, shows Chassis Profiles and FREE <= LV 10 respec, closes with Escape', async ({
  page,
}) => {
  const errors = await bootOutpost04Hub(page);

  const calibrationPanel = page.getByTestId('calibration-bench-panel');
  await expect(calibrationPanel).toBeHidden();

  // Walk up to Dr. Maren Solis (gaffer) station and interact (KeyC now toggles the unified Character & Gear sheet)
  await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    const gaffer = g.probe().stations.find((s) => s.kind === 'gaffer');
    if (!gaffer) throw new Error('no gaffer station');
    for (let n = 0; n < 240; n++) {
      const s = g.probe().stations.find((st) => st.kind === 'gaffer');
      if (!s || s.dist < 1.6) break;
      g.setActions({ moveTo: { x: gaffer.x, z: gaffer.z } });
      g.step(6);
    }
    g.setActions({ moveTo: null, interact: true });
    await g.frame();
  });

  // If Dr. Maren Solis's first-time Outpost-04 transmission opens first, dismiss it and open the bench
  if (await page.getByTestId('story-dialog').isVisible()) {
    await page.keyboard.press('Escape');
    await page.evaluate(async () => {
      window.__game?.setActions({ moveTo: null, interact: false });
      await window.__game?.frame();
    });
  }
  if (!(await calibrationPanel.isVisible())) {
    await page.evaluate(async () => {
      window.__game?.setActions({ moveTo: null, interact: true });
      await window.__game?.frame();
    });
  }

  await expect(calibrationPanel).toBeVisible();
  await expect(page.getByTestId('calibration-bench-title')).toContainText(/CALIBRATION BENCH/i);
  await expect(page.getByTestId('calibration-greeting')).toBeVisible();

  // Verify Chassis Profile options are rendered
  const profileList = page.getByTestId('calibration-profile-list');
  await expect(profileList).toBeVisible();
  const profileCards = profileList.locator('[data-profile-id]');
  expect(await profileCards.count()).toBeGreaterThanOrEqual(3);

  // Verify FREE <= LV 10 respec cost display
  const costBadge = page.getByTestId('calibration-cost-badge');
  await expect(costBadge).toBeVisible();
  await expect(costBadge).toHaveAttribute('data-free', 'true');
  await expect(costBadge).toContainText(/FREE.*LV 10/i);

  // Close with Escape
  await page.keyboard.press('Escape');
  await expect(calibrationPanel).toBeHidden();

  expect(errors).toEqual([]);
});

test('Outpost-04 Inventory / Gear overlay opens and closes cleanly with Escape', async ({ page }) => {
  const errors = await bootOutpost04Hub(page);

  const hudRoot = page.getByTestId('hud-root');
  await expect(hudRoot).toBeVisible();
  await expect(hudRoot).toHaveAttribute('data-overlay', 'none');

  // Trigger KeyI (live loop) or HUD GEAR hotbar control (deterministic ?test=1 mode)
  await page.keyboard.press('KeyI');
  const openedByKey = (await hudRoot.getAttribute('data-overlay')) === 'inventory';
  if (!openedByKey) {
    const gearButton = page.getByTestId('action-dock').locator('button', { hasText: 'GEAR' });
    await expect(gearButton).toBeVisible();
    await gearButton.click();
  }

  await expect(hudRoot).toHaveAttribute('data-overlay', 'inventory');
  await expect(page.getByTestId('inv-rig-meta')).toBeVisible();

  // Close cleanly with Escape
  await page.keyboard.press('Escape');
  await expect(hudRoot).toHaveAttribute('data-overlay', 'none');

  expect(errors).toEqual([]);
});

test('Outpost-04 World Sector Atlas opens with KeyN, displays Sector I corroded_noir node, and closes with Escape', async ({
  page,
}) => {
  const errors = await bootOutpost04Hub(page);

  const hudRoot = page.getByTestId('hud-root');
  const worldMap = page.getByTestId('world-map');
  await expect(worldMap).toBeHidden();

  // Open World Sector Atlas via KeyN
  await page.keyboard.press('KeyN');
  await expect(hudRoot).toHaveAttribute('data-overlay', 'worldMap');
  await expect(worldMap).toBeVisible();

  // Verify Outpost-04 hub node and Sector I corroded_noir combat zone node are present & unlocked
  const outpostNode = worldMap.locator('[data-tileset="projection_sanctuary"]');
  await expect(outpostNode).toBeVisible();
  await expect(outpostNode).toHaveAttribute('data-locked', 'false');

  const corrodedNoirNode = worldMap.locator('[data-tileset="corroded_noir"]');
  await expect(corrodedNoirNode).toBeVisible();
  await expect(corrodedNoirNode).toHaveAttribute('data-locked', 'false');

  // Close cleanly with Escape
  await page.keyboard.press('Escape');
  await expect(worldMap).toBeHidden();
  await expect(hudRoot).toHaveAttribute('data-overlay', 'none');

  expect(errors).toEqual([]);
});

test('C opens gear and G opens calibration without opening both panels', async ({ page }) => {
  const errors = await bootOutpost04Hub(page);
  const gear = page.getByTestId('inventory-panel');
  const calibration = page.getByTestId('calibration-bench-panel');
  await page.keyboard.press('KeyC');
  await expect(gear).toBeVisible();
  await expect(calibration).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(gear).toBeHidden();
  await page.keyboard.press('KeyG');
  await page.evaluate(() => window.__game?.frame());
  if (await page.getByTestId('story-dialog').isVisible()) {
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.__game?.frame());
  }
  await expect(calibration).toBeVisible();
  await expect(gear).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(calibration).toBeHidden();
  expect(errors).toEqual([]);
});
