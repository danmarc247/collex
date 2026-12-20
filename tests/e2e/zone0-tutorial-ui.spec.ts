import { existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

const PROLOGUE_URL = '/?forceWebGL=1&seed=7';
const LIVE_SCREENSHOT_PATH =
  '/Users/daniel/.gemini/antigravity/brain/e6abfe87-1db0-44c0-9485-a1240b3d42a4/live_zone0_corridor_clean.png';

function attachErrorCollectors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

async function bootMainMenuAndLaunchZone0(page: Page): Promise<string[]> {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(PROLOGUE_URL);

  // Wait for intro loader to finish and detach, and for the Title Screen to become visible.
  await page.locator('[data-testid="intro-loader"]').waitFor({ state: 'detached', timeout: 30_000 });
  const titleScreen = page.locator('[data-testid="title-screen"]:not([hidden])');
  await expect(titleScreen).toBeVisible({ timeout: 30_000 });

  // Verify New Game CTA label and all 6 roster slots.
  const startBtn = page.getByTestId('title-start');
  await expect(startBtn).toBeVisible();
  await expect(startBtn).toHaveText('NEW GAME // ZONE 0 PROLOGUE');
  for (let i = 0; i < 6; i++) {
    await expect(page.getByTestId(`roster-slot-${i}`)).toBeVisible();
  }

  // Launch Zone 0 Prologue.
  await startBtn.click();

  // Wait for zone preload overlay to finish fading out and the Prologue banner to appear.
  await page.locator('[data-testid="zone-preload-overlay"]').waitFor({ state: 'hidden', timeout: 30_000 });
  const prologueBanner = page.locator('[data-testid="prologue-banner"]:not([hidden])');
  await expect(prologueBanner).toBeVisible({ timeout: 30_000 });

  return errors;
}

test('Zone 0 Prologue UI: initial state, live screenshot, and Step 1 -> Step 2 -> Step 3 progression', async ({
  page,
}) => {
  const errors = await bootMainMenuAndLaunchZone0(page);

  // 1. Unit Level 1 badge
  const levelBadge = page.getByTestId('hud-player-level');
  await expect(levelBadge).toBeVisible();
  await expect(levelBadge).toHaveText('LV 01');

  // 2. Place header shows Zone 0 Prologue Corridor
  const placeName = page.locator('.place-name');
  await expect(placeName).toBeVisible();
  await expect(placeName).toHaveText('ZONE 0 // PROLOGUE CORRIDOR');

  // 3. No Sector Clearance 480-enemy bar during Zone 0 Prologue
  const clearanceHud = page.locator('.sector-clearance-hud');
  if ((await clearanceHud.count()) > 0) {
    await expect(clearanceHud).toBeHidden();
    await expect(clearanceHud).not.toContainText('REMAINING: 480');
  }

  // 4. Step 1 Banner & clean corridor visibility (no orbital glitch overlay)
  const stepEl = page.getByTestId('prologue-step');
  const headlineEl = page.getByTestId('prologue-headline');
  await expect(stepEl).toContainText('STEP 1 OF 4');
  await expect(headlineEl).toContainText('MOVE FORWARD');

  const orbitalOverlay = page.locator('[data-testid="orbital-transition-overlay"]');
  if ((await orbitalOverlay.count()) > 0) {
    await expect(orbitalOverlay).toBeHidden();
  }

  // Wait 2 animation frames so the post-preload clean frame has rendered before capture.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        }),
      ),
  );

  // Capture fresh clean live screenshot of Zone 0 corridor
  if (existsSync(dirname(LIVE_SCREENSHOT_PATH))) {
    await page.screenshot({ path: LIVE_SCREENSHOT_PATH });
  }

  // Ensure the canvas/document has focus for live keyboard input
  await page
    .locator('canvas')
    .first()
    .click({ position: { x: 640, y: 360 } });

  // 5. Step 1 -> Step 2 (Move east along the corridor by holding KeyD)
  await page.keyboard.down('KeyD');
  try {
    await expect(stepEl).toContainText('STEP 2 OF 4', { timeout: 15_000 });
  } finally {
    await page.keyboard.up('KeyD');
  }
  await expect(headlineEl).toContainText('DASH');

  // 6. Step 2 -> Step 3 (Press Space to dodge/dash)
  await page.keyboard.press('Space');
  await expect(stepEl).toContainText('STEP 3 OF 4', { timeout: 10_000 });
  await expect(headlineEl).toContainText('ATTACK');
  await expect(headlineEl).toContainText('(0/3)');

  // 7. Verify Step 3 combat readiness: move forward along the corridor and fire primary attack
  // while confirming no clearance bar or orbital glitch overlay reappears.
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(450);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyJ');
  await page.waitForTimeout(350);
  await page.keyboard.up('KeyJ');

  await expect(placeName).toHaveText('ZONE 0 // PROLOGUE CORRIDOR');
  if ((await clearanceHud.count()) > 0) {
    await expect(clearanceHud).toBeHidden();
  }
  if ((await orbitalOverlay.count()) > 0) {
    await expect(orbitalOverlay).toBeHidden();
  }

  expect(errors).toEqual([]);
});

test('Zone 0 Prologue UI: [SKIP TUTORIAL] hides banner and transitions cleanly to Outpost-04 Hub', async ({
  page,
}) => {
  const errors = await bootMainMenuAndLaunchZone0(page);

  const prologueBanner = page.getByTestId('prologue-banner');
  const skipBtn = page.getByTestId('prologue-skip');
  await expect(prologueBanner).toBeVisible();
  await expect(skipBtn).toBeVisible();

  await skipBtn.click();

  // Wait for hub transit overlay (if shown) to hide and the Prologue banner to hide
  await page.locator('[data-testid="zone-preload-overlay"]').waitFor({ state: 'hidden', timeout: 30_000 });
  await expect(prologueBanner).toBeHidden({ timeout: 15_000 });

  // Verify place header transitioned into Outpost-04 / Projection Sanctuary
  const placeName = page.locator('.place-name');
  await expect(placeName).toBeVisible({ timeout: 15_000 });
  await expect(placeName).toContainText(/OUTPOST-04|PROJECTION SANCTUARY/i);

  expect(errors).toEqual([]);
});
