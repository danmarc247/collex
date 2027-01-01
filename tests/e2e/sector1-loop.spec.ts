import { expect, type Page, test } from '@playwright/test';
import { attachErrorCollectors, bootTestMode, firstLaunch } from './gameBoot';

const TITLE_URL = '/?forceWebGL=1';
const HUB_URL = '/?test=1&seed=7&scene=hub&forceWebGL=1';
const TENEMENT_URL = '/?test=1&seed=7&scene=tenement&forceWebGL=1';
const DEV_URL = '/?debug=1&forceWebGL=1';

async function bootInteractiveTitle(page: Page, url: string): Promise<string[]> {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await firstLaunch(page, url);
  await expect(page.locator('.intro-loader')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 60_000 });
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

test('title screen renders Campaign branding and 6-slot Character Roster with zero dead Endless menu items', async ({
  page,
}) => {
  const errors = await bootInteractiveTitle(page, TITLE_URL);

  const titleScreen = page.getByTestId('title-screen');
  await expect(page.getByTestId('title-campaign-subtitle')).toContainText('THE LEGEND TO COME');

  const roster = page.getByTestId('title-roster');
  await expect(roster).toBeVisible();
  await expect(roster.locator('[data-testid^="roster-slot-"]')).toHaveCount(6);

  await expect(page.getByTestId('title-deploy')).toHaveCount(0);
  await expect(page.getByTestId('title-start')).toHaveCount(0);
  await expect(page.getByTestId('title-settings')).toBeVisible();

  const titleText = (await titleScreen.innerText()).trim();
  expect(titleText).not.toMatch(/\bendless\b/i);
  expect(errors).toEqual([]);
});

test('Outpost-04 Hub boots with zero page errors, renders K-04 LV 01 badge, and steps cleanly', async ({
  page,
}) => {
  const errors = await bootTestMode(page, HUB_URL);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();

  await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    g.step(10);
    await g.frame();
  });

  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(snap).toMatchObject({ seed: 7, tick: 11, scene: 'hub', backend: 'webgl2', flow: 'playing' });
  expect(snap?.player).not.toBeNull();

  const levelBadge = page.getByTestId('dock-level');
  await expect(levelBadge).toBeVisible();
  await expect(levelBadge).toHaveText('LV01');
  await expect(levelBadge).toHaveAttribute('data-level', '1');

  expect(errors).toEqual([]);
});

test('Sector 1 Zone 1 boots with zero page errors, steps combat ticks cleanly, and is deterministic', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  const errorsA = await bootTestMode(page, TENEMENT_URL);
  const errorsB = await bootTestMode(other, TENEMENT_URL);

  const snaps = [];
  for (const p of [page, other]) {
    expect(await p.evaluate(() => window.__game?.error)).toBeNull();
    await p.evaluate(async () => {
      const g = window.__game;
      if (!g) throw new Error('missing __game hooks');
      g.setActions({ moveX: 0.75, moveZ: 0.3, attack: true });
      g.step(60);
      g.setActions({ moveX: 0, moveZ: 0, dodge: true, attack: true });
      g.step(60);
      await g.frame();
    });
    snaps.push(await p.evaluate(() => window.__game?.snapshot()));
  }

  expect(snaps[0]).toMatchObject({
    seed: 7,
    tick: 121,
    scene: 'tenement',
    backend: 'webgl2',
    flow: 'playing',
  });
  expect(snaps[0]?.player).not.toBeNull();

  const stripRenderCounters = (s: unknown) => ({ ...(s as object), drawCalls: 0, triangles: 0 });
  expect(stripRenderCounters(snaps[0])).toEqual(stripRenderCounters(snaps[1]));
  expect(errorsA).toEqual([]);
  expect(errorsB).toEqual([]);
});

test('Sector 1 Zone 1 renders full-HP enemy nameplates, non-overlapping CLEARANCE HUD, non-black canvas, and live screenshot', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const errors = await bootTestMode(page, TENEMENT_URL);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();

  // At 9 m the nearest anchor for seed 7 is below the 720 px viewport.
  // Playwright considers off-screen DOM nodes visible if they have a layout box.
  const approach = (distance: number) =>
    page.evaluate(async (limit) => {
      const g = window.__game;
      if (!g) throw new Error('missing __game hooks');
      for (let i = 0; i < 60; i++) {
        const target = g.probe().enemy;
        if (!target || target.dist <= limit) break;
        g.setActions({ moveTo: { x: target.x, z: target.z }, attack: false });
        g.step(6);
      }
      g.setActions({ moveTo: null, attack: false });
      await g.frame();
    }, distance);
  await approach(9);
  const nameplates = page.locator('[data-testid="enemy-nameplate"]:visible');
  await expect(nameplates).toHaveCount(0);
  await approach(5);

  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(snap).toMatchObject({
    seed: 7,
    scene: 'tenement',
    backend: 'webgl2',
    flow: 'playing',
  });
  expect(snap?.player).not.toBeNull();

  // Verify full-HP enemy nameplates render visibly in Sector 1 combat zones.
  await expect(nameplates.first()).toBeInViewport();
  const fullHpNameplate = page.locator('[data-testid="enemy-nameplate"][data-pct="100"]:visible').first();
  await expect(fullHpNameplate).toBeVisible();
  await expect(fullHpNameplate).toBeInViewport({ ratio: 1 });
  await expect(fullHpNameplate.getByTestId('ebar-level')).toHaveText(/^LV\s+\d+$/);
  await expect(fullHpNameplate.getByTestId('ebar-hp-fill')).toHaveCSS('width', /.+/);

  // Verify top-center CLEARANCE HUD renders cleanly without overlapping the zone title banner.
  const clearanceHud = page.getByTestId('sector-clearance-hud');
  await expect(clearanceHud).toBeVisible();
  await expect(page.getByTestId('sector-clearance-label')).toContainText('CLEARANCE');

  const placeBanner = page.locator('.hud .place');
  await expect(placeBanner).toBeVisible();

  const [placeBox, clearanceBox] = await Promise.all([placeBanner.boundingBox(), clearanceHud.boundingBox()]);
  expect(placeBox).not.toBeNull();
  expect(clearanceBox).not.toBeNull();
  if (placeBox && clearanceBox) {
    const separatedVertically =
      placeBox.y + placeBox.height <= clearanceBox.y || clearanceBox.y + clearanceBox.height <= placeBox.y;
    const separatedHorizontally =
      placeBox.x + placeBox.width <= clearanceBox.x || clearanceBox.x + clearanceBox.width <= placeBox.x;
    expect(separatedVertically || separatedHorizontally).toBe(true);
    if (separatedVertically) {
      const gapPx = Math.min(
        Math.abs(clearanceBox.y - (placeBox.y + placeBox.height)),
        Math.abs(placeBox.y - (clearanceBox.y + clearanceBox.height)),
      );
      expect(gapPx).toBeGreaterThanOrEqual(4);
    }
  }

  // Capture verified live Sector 1 Zone 1 screenshot and confirm non-black canvas rendering.
  await captureAndVerifyNonBlack(page, testInfo.outputPath('live_s1_zone1_verified.png'));
  expect(errors).toEqual([]);
});

test('Debug LIBRARY LAB renders Per-Library Memory & CPU Profiler', async ({ page }) => {
  const errors = await bootInteractiveTitle(page, DEV_URL);

  const debugTrigger = page.getByTestId('debug-trigger');
  await expect(debugTrigger).toBeVisible();
  await debugTrigger.click();

  const debugAtlas = page.getByTestId('debug-atlas');
  await expect(debugAtlas).toBeVisible();

  const libTab = debugAtlas.locator('button[data-tab="libraries"]');
  await expect(libTab).toHaveText('LIBRARY LAB');
  await libTab.click();

  const profiler = page.getByTestId('dbg-lib-profiler');
  await expect(profiler).toBeVisible();
  await expect(profiler).toContainText('MEMORY & CPU PROFILER (PER LIBRARY)');
  await expect(profiler.locator('table')).toBeVisible();

  expect(errors).toEqual([]);
});
