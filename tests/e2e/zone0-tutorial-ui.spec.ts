import { expect, type Page, test } from '@playwright/test';
import { attachErrorCollectors, firstLaunch } from './gameBoot';
import { playFor } from './gameTime';

const PROLOGUE_URL = '/?forceWebGL=1&seed=7';

interface OrbitStep {
  play: boolean;
  label: boolean;
  stats: boolean;
}

/**
 * Notes what is on screen at every drawn step of the transition. A slow machine draws only a few steps
 * and can jump over full cover, so polling for it fails; orbitalTransitionOverlay.test.ts checks the curve and
 * arrivalHud.browser.test.ts the HUD.
 */
async function watchOrbit(page: Page): Promise<void> {
  await page.evaluate(() => {
    const steps: OrbitStep[] = [];
    Object.assign(window, { __orbit: steps });
    const seen = (selector: string) =>
      document.querySelector(selector)?.checkVisibility({ visibilityProperty: true }) ?? false;
    new MutationObserver(() => {
      const orbit = document.querySelector<HTMLElement>('[data-testid="orbital-transition-overlay"]');
      if (!orbit || orbit.hidden) return;
      steps.push({
        play: seen('.layer-play'),
        label: seen('[data-testid="orbital-transition-label"]'),
        stats: seen('[data-testid="stats-overlay"]'),
      });
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] });
  });
}

async function bootMainMenuAndLaunchZone0(page: Page): Promise<string[]> {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await firstLaunch(page, PROLOGUE_URL);

  // Wait for intro loader to finish and detach, and for the Title Screen to become visible.
  await page.locator('[data-testid="intro-loader"]').waitFor({ state: 'detached', timeout: 90_000 });
  const titleScreen = page.locator('[data-testid="title-screen"]:not([hidden])');
  await expect(titleScreen).toBeVisible({ timeout: 30_000 });

  // Verify New Game CTA label and all 6 roster slots.
  const startBtn = page.getByTestId('roster-create-0');
  await expect(startBtn).toBeVisible();
  await expect(startBtn).toHaveText('+ NEW CHARACTER');
  for (let i = 0; i < 6; i++) {
    await expect(page.getByTestId(`roster-slot-${i}`)).toBeVisible();
  }

  // Launch Zone 0 Prologue.
  await startBtn.click();
  await watchOrbit(page);
  await page.getByTestId('roster-create-confirm').click();
  const orbit = page.getByTestId('orbital-transition-overlay');
  await expect(orbit).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId('zone-preload-overlay')).toBeHidden();
  await page.screenshot({ path: test.info().outputPath('orbit.png') });

  const prologueBanner = page.locator('[data-testid="prologue-banner"]:not([hidden])');
  await expect(prologueBanner).toBeVisible({ timeout: 30_000 });

  const steps = await page.evaluate(() => (window as unknown as { __orbit: OrbitStep[] }).__orbit);
  expect(steps.filter((step) => step.label)).toEqual([]);
  // Whether a hidden HUD gets drawn at all depends on the machine: GitHub can jump from the first picture past the
  // moment it returns. arrivalHud.browser.test.ts checks that with a clock of its own; here nothing may stay behind.
  expect(steps.filter((step) => !step.play && step.stats)).toEqual([]);

  return errors;
}

test('Zone 0 Prologue UI: initial state, live screenshot, and Step 1 -> route line', async ({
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

  // 4. The orbital entry fades away before the clean corridor capture.
  const stepEl = page.getByTestId('prologue-step');
  const headlineEl = page.getByTestId('prologue-headline');
  await expect(stepEl).toContainText('STEP 1 OF 4');
  await expect(headlineEl).toContainText('MOVE FORWARD');

  const orbitalOverlay = page.locator('[data-testid="orbital-transition-overlay"]');
  await expect(orbitalOverlay).toHaveAttribute('data-glitch-variant', /.+/, { timeout: 15000 });
  await expect(orbitalOverlay).toBeHidden({ timeout: 15000 });
  await expect(page.locator('.layer-play')).toHaveCSS('opacity', '1');
  await expect(page.getByTestId('stats-overlay')).toBeVisible();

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
  // 6. The dash is asked for only at the grated seam, 13 m on; until then the banner shows the way.
  // zone0-tutorial-walk.spec.ts plays the rest in simulation steps.
  await expect(headlineEl).toHaveText('FOLLOW THE CYAN MARKERS');
  await page.keyboard.press('Space');
  await playFor(page, 0.6);
  await expect(stepEl).toContainText('STEP 2 OF 4');
  await page.screenshot({ path: testInfo.outputPath('live_zone0_route_line.png') });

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
  test.setTimeout(300_000);
  // Fades and scene builds advance with rendered frames, and a busy machine draws only a few in the default 5 s.
  const settled = expect.configure({ timeout: 60_000 });
  const errors = await bootMainMenuAndLaunchZone0(page);

  const prologueBanner = page.getByTestId('prologue-banner');
  const skipBtn = page.getByTestId('prologue-skip');
  await settled(prologueBanner).toBeVisible();
  await settled(skipBtn).toBeVisible();
  await expect(page.getByTestId('hotbar-skills-btn')).toBeHidden();
  await expect(page.locator('.dock-hotbar')).toBeHidden();

  const effect = page.getByTestId('orbital-transition-overlay');
  await settled(effect).toHaveAttribute('data-glitch-variant', /.+/);
  const opening = await effect.getAttribute('data-glitch-variant');
  await skipBtn.click();

  // Wait for hub transit overlay (if shown) to hide and the Prologue banner to hide
  await settled(prologueBanner).toBeHidden();

  // Verify place header transitioned into Outpost-04 / Projection Sanctuary
  const placeName = page.locator('.place-name');
  await settled(placeName).toBeVisible();
  // The banner hides at once, but the old name stays until the hub is built, which takes a while.
  await settled(placeName).toContainText(/OUTPOST-04|PROJECTION SANCTUARY/i);
  // The HUD can publish the new hub while the loading card is still compiling its materials.
  await settled(page.getByTestId('zone-preload-overlay')).toBeHidden();
  await settled(effect).not.toHaveAttribute('data-glitch-variant', opening ?? '');
  await settled(effect).toBeHidden();
  await settled(page.locator('.hub-nameplate[data-guided]')).toContainText('Vesper Kroll');
  await settled(page.locator('.dock-hotbar .dock-skill:visible')).toHaveCount(4);
  // The skills are taught after the second map; until then their panel is no button.
  await expect(page.getByTestId('hotbar-skills-btn')).toBeHidden();
  await checkGuideClearance(page);
  await page.screenshot({ path: test.info().outputPath('guide.png') });
  await page.keyboard.press('KeyB');
  await settled(page.locator('.hub-nameplate[data-guided]')).toContainText('Pell Hargreave');
  const talk = page.getByTestId('story-dialog');
  await settled(talk).toBeVisible();
  await page.keyboard.press('Escape');
  await settled(talk).toBeHidden();
  // First-arrival intro talk with Kroll does not hijack the screen with the bounty board.
  const closeBoard = page.getByTestId('hub-bounty-close');
  await expect(closeBoard).toBeHidden();
  await settled(page.locator('.bark:visible').first()).toBeHidden();
  await checkGuideClearance(page);
  await page.screenshot({ path: test.info().outputPath('pell.png') });
  await page.keyboard.press('KeyV');
  await settled(page.locator('.hub-nameplate[data-guided]')).toContainText('Start Sector I');

  expect(errors).toEqual([]);
});

async function checkGuideClearance(page: Page): Promise<void> {
  // Debug trigger stays hidden by default until 0 is pressed 3× rapidly.
  await expect(page.getByTestId('debug-trigger')).toBeHidden();
  const unobstructed = await page.locator('.hub-nameplate[data-guided]').evaluate((el) => {
    const marker = el.getBoundingClientRect();
    return [...document.querySelectorAll('.currencies, .minimap, .action-dock, .place, .dbg-trigger')].every(
      (panel) => {
        const r = panel.getBoundingClientRect();
        return (
          !r.width ||
          marker.right <= r.left ||
          marker.left >= r.right ||
          marker.top >= r.bottom ||
          marker.bottom <= r.top
        );
      },
    );
  });
  expect(unobstructed).toBe(true);
}
