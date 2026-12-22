import { expect, type Page, test } from '@playwright/test';
import { playFor } from './gameTime';

const PROLOGUE_URL = '/?forceWebGL=1&seed=7';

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
  await page.locator('[data-testid="zone-preload-overlay"]').waitFor({ state: 'hidden', timeout: 60_000 });
  const prologueBanner = page.locator('[data-testid="prologue-banner"]:not([hidden])');
  await expect(prologueBanner).toBeVisible({ timeout: 30_000 });

  return errors;
}

test('Zone 0 Prologue UI: initial state, live screenshot, and Step 1 -> Step 2 -> Step 3 progression', async ({
  page,
}, testInfo) => {
  // Under software drawing on two CPUs the walk in step 1 alone takes about a minute.
  test.setTimeout(240_000);
  const errors = await bootMainMenuAndLaunchZone0(page);

  // 1. Unit Level 1 badge
  const levelBadge = page.getByTestId('dock-level');
  await expect(levelBadge).toBeVisible();
  await expect(levelBadge).toHaveText('LV01');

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
  await page.screenshot({ path: testInfo.outputPath('live_zone0_corridor_clean.png') });

  // Ensure the canvas/document has focus for live keyboard input without blocking on SwiftShader animation stability.
  await page.mouse.click(640, 360);

  // 5. Step 1 -> Step 2 (Move east along the corridor by holding KeyD). The walk needs about 0.8 s of play,
  // however long the computer takes to draw it, so the limit is in game seconds.
  await page.keyboard.down('KeyD');
  try {
    const walked = await playFor(page, 3, { testId: 'prologue-step', text: 'STEP 2 OF 4' });
    expect(walked, 'holding D for 3 s of play reaches step 2').toBe(true);
  } finally {
    await page.keyboard.up('KeyD');
  }
  await expect(headlineEl).toContainText('DASH');

  // 6. Step 2 -> Step 3 (Press Space to dodge/dash)
  await page.keyboard.press('Space');
  const dashed = await playFor(page, 3, { testId: 'prologue-step', text: 'STEP 3 OF 4' });
  expect(dashed, 'one dash reaches step 3 within 3 s of play').toBe(true);
  await expect(headlineEl).toContainText('ATTACK');
  await expect(headlineEl).toContainText('(0/3)');

  // 7. Verify Step 3 combat readiness: move forward along the corridor and fire primary attack
  // while confirming no clearance bar or orbital glitch overlay reappears.
  await page.keyboard.down('KeyD');
  await playFor(page, 0.45);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyJ');
  await playFor(page, 0.35);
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
  // This test performs two full live WebGL2 SwiftShader scene builds (Zone 0 -> Outpost-04 Hub).
  test.setTimeout(180_000);
  const errors = await bootMainMenuAndLaunchZone0(page);

  const prologueBanner = page.getByTestId('prologue-banner');
  const skipBtn = page.getByTestId('prologue-skip');
  await expect(prologueBanner).toBeVisible();
  await expect(skipBtn).toBeVisible();

  await skipBtn.click();

  // Wait for hub transit overlay (if shown) to hide and the Prologue banner to hide
  await page.locator('[data-testid="zone-preload-overlay"]').waitFor({ state: 'hidden', timeout: 90_000 });
  await expect(prologueBanner).toBeHidden({ timeout: 15_000 });

  // Verify place header transitioned into Outpost-04 / Projection Sanctuary
  const placeName = page.locator('.place-name');
  await expect(placeName).toBeVisible({ timeout: 15_000 });
  await expect(placeName).toContainText(/OUTPOST-04|PROJECTION SANCTUARY/i);

  expect(errors).toEqual([]);
});
