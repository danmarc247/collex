import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, type TestInfo, test } from '@playwright/test';
import { attachErrorCollectors, firstLaunch, waitForGame } from './gameBoot';

const TITLE_URL = '/?forceWebGL=1&seed=7';
const TENEMENT_URL = '/?test=1&seed=7&scene=tenement&forceWebGL=1';
const VIEWPORT = { width: 1280, height: 720 } as const;

async function bootSector1(page: Page): Promise<string[]> {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize(VIEWPORT);
  await page.goto(TENEMENT_URL);
  await waitForGame(page);

  await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    g.step(12);
    await g.frame();
  });

  return errors;
}

async function waitTwoFrames(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        }),
      ),
  );
}

async function captureScreenshot(page: Page, testInfo: TestInfo, filename: string): Promise<void> {
  await waitTwoFrames(page);
  const outPath = testInfo.outputPath(filename);
  const pngBuffer = await page.screenshot({ path: outPath });
  expect(pngBuffer.byteLength).toBeGreaterThan(20_000);

  const captureDir = process.env.COLLEX_UI_SHOTS_DIR;
  if (captureDir) {
    mkdirSync(captureDir, { recursive: true });
    copyFileSync(outPath, join(captureDir, filename));
  }
}

test('Test 1 — In-Game Tactical HUD & Minimap Zoom', async ({ page }, testInfo) => {
  const errors = await bootSector1(page);

  // Verify tactical HUD clusters: HP, Energy, Level, Hotbar, [K] SKILLS button, Corner Minimap.
  await expect(page.getByTestId('dock-level')).toBeVisible();
  await expect(page.getByTestId('dock-hp')).toBeVisible();
  await expect(page.getByTestId('dock-energy')).toBeVisible();
  await expect(page.getByTestId('action-dock')).toBeVisible();
  await expect(page.getByTestId('skill-slot-0')).toBeVisible();
  const dockBox = await page.getByTestId('action-dock').boundingBox();
  expect(dockBox?.height).toBeLessThanOrEqual(68);
  // Every button stays inside the dock, on one line, with no clipped or overlapping text.
  const dockProblems = () =>
    page.getByTestId('action-dock').evaluate((dock) => {
      const problems: string[] = [];
      const box = dock.getBoundingClientRect();
      if (box.left < 0 || box.right > window.innerWidth) problems.push('dock leaves the screen');
      for (const btn of dock.querySelectorAll<HTMLElement>('.dock-slot')) {
        const b = btn.getBoundingClientRect();
        if (b.width === 0 && b.height === 0) continue;
        const name = btn.textContent ?? '';
        if (b.left < box.left || b.right > box.right) problems.push(`outside the dock: ${name}`);
        if (btn.scrollWidth > btn.clientWidth) problems.push(`clipped text: ${name}`);
        const texts = [...btn.querySelectorAll<HTMLElement>('span')]
          .filter((el) => el.textContent && !el.matches('.dock-skill-cd') && el.getClientRects().length > 0)
          .map((el) => el.getBoundingClientRect());
        texts.forEach((p, i) => {
          for (const q of texts.slice(i + 1)) {
            const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
            const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
            if (w > 1 && h > 1) problems.push(`overlapping text: ${name}`);
          }
        });
      }
      return problems;
    });
  expect(await dockProblems()).toEqual([]);
  await page.setViewportSize({ width: 640, height: 360 });
  expect(await dockProblems()).toEqual([]);
  await page.setViewportSize(VIEWPORT);
  await expect(page.getByTestId('hotbar-skills-btn')).toBeVisible();
  await expect(page.getByTestId('hotbar-skills-btn')).toContainText('SKILLS');
  await expect(page.getByTestId('hud-minimap')).toBeVisible();
  await expect(page.getByTestId('minimap-readout')).toBeVisible();

  await captureScreenshot(page, testInfo, 'ui_improved_tactical_hud.png');

  // Exercise corner minimap [+] and [-] discrete zoom buttons.
  const zoomIn = page.getByTestId('minimap-radar-zoom-in');
  const zoomOut = page.getByTestId('minimap-radar-zoom-out');
  await expect(zoomIn).toBeVisible();
  await expect(zoomOut).toBeVisible();

  // Zoom in to max step and verify [+] becomes disabled.
  for (let i = 0; i < 3; i++) {
    if (await zoomIn.isEnabled()) await zoomIn.click();
  }
  await expect(zoomIn).toBeDisabled();
  await expect(zoomOut).toBeEnabled();

  // Zoom back out to min step and verify [-] becomes disabled, then step back to middle.
  for (let i = 0; i < 3; i++) {
    if (await zoomOut.isEnabled()) await zoomOut.click();
  }
  await expect(zoomOut).toBeDisabled();
  await expect(zoomIn).toBeEnabled();
  await zoomIn.click();
  await expect(zoomIn).toBeEnabled();
  await expect(zoomOut).toBeEnabled();

  expect(errors).toEqual([]);
});

test('Test 2 — Tabbed Options Menu & Live Skin Switching', async ({ page }, testInfo) => {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize(VIEWPORT);
  await firstLaunch(page, TITLE_URL);
  await page.locator('[data-testid="intro-loader"]').waitFor({ state: 'detached', timeout: 60_000 });
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 60_000 });

  // Open Options from the Title Screen (live non-test mode so localStorage persistence runs).
  await page.getByTestId('title-settings').click();

  const settingsPanel = page.getByTestId('settings-panel');
  await expect(settingsPanel).toBeVisible();

  // Verify all 4 tabs exist and are labeled.
  const displayTab = page.getByTestId('options-tab-display');
  const gameplayTab = page.getByTestId('options-tab-gameplay');
  const audioTab = page.getByTestId('options-tab-audio');
  const controlsTab = page.getByTestId('options-tab-controls');
  await expect(displayTab).toBeVisible();
  await expect(gameplayTab).toBeVisible();
  await expect(audioTab).toBeVisible();
  await expect(controlsTab).toBeVisible();

  // Capture crisp Options Menu screenshot on Display & Skin tab.
  await captureScreenshot(page, testInfo, 'ui_improved_options_menu.png');

  // Switch UI skin from industrial-noir to high-contrast-telemetry and verify document dataset.
  const skinSelect = page.getByTestId('set-uiSkin');
  await expect(skinSelect).toBeVisible();
  await skinSelect.selectOption('high-contrast-telemetry');
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.uiSkin))
    .toBe('high-contrast-telemetry');

  // Adjust UI scale slider to 1.15.
  const scaleSlider = page.getByTestId('set-hudScale');
  await expect(scaleSlider).toBeVisible();
  await scaleSlider.evaluate((el) => {
    const input = el as HTMLInputElement;
    input.value = '1.15';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  // Verify Gameplay tab toggles.
  await gameplayTab.click();
  await expect(page.getByTestId('options-panel-gameplay')).toBeVisible();
  const subtitlesCheck = page.getByTestId('set-subtitles');
  const prevSubtitles = await subtitlesCheck.isChecked();
  await subtitlesCheck.click();
  await expect(subtitlesCheck).toBeChecked({ checked: !prevSubtitles });

  // Verify Audio tab controls.
  await audioTab.click();
  await expect(page.getByTestId('options-panel-audio')).toBeVisible();
  await expect(page.getByTestId('set-master')).toBeVisible();

  // Verify Controls tab and Reset Defaults button.
  await controlsTab.click();
  await expect(page.getByTestId('options-panel-controls')).toBeVisible();
  await expect(page.getByTestId('controls-bind-list')).toBeVisible();
  for (const size of [VIEWPORT, { width: 640, height: 360 }]) {
    await page.setViewportSize(size);
    await waitTwoFrames(page);
    const list = page.getByTestId('controls-bind-list');
    expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath(`controls-${size.width}.png`) });
  }
  await page.setViewportSize(VIEWPORT);
  await page.getByRole('button', { name: 'Dodge, input 1: Space, change' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('options-panel-controls')).toBeVisible();
  await page.getByTestId('bind-stim').click();
  await page.keyboard.press('v');
  await expect(page.getByTestId('bind-stim')).toHaveText('V');
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('collex.uiOptions.v1') ?? '{}').bindings?.stim),
    )
    .toEqual(['KeyV']);
  await page.getByTestId('controls-reset-defaults').click();
  await page.getByTestId('bind-confirm').click();
  await expect(page.getByTestId('bind-stim')).toHaveText('Q');

  // Confirm collex.uiOptions.v1 is persisted in localStorage.
  const persisted = await page.evaluate(() => {
    const raw = window.localStorage.getItem('collex.uiOptions.v1');
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  });
  expect(persisted).not.toBeNull();
  expect(persisted?.uiSkin).toBe('high-contrast-telemetry');
  expect(persisted?.hudScale).toBeCloseTo(1.15, 2);

  // Switch back to industrial-noir and default scale after verifying.
  await displayTab.click();
  await skinSelect.selectOption('industrial-noir');
  await scaleSlider.evaluate((el) => {
    const input = el as HTMLInputElement;
    input.value = '1';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.uiSkin))
    .toBe('industrial-noir');

  await page.getByTestId('settings-close').click();
  await expect(settingsPanel).toBeHidden();
  expect(errors).toEqual([]);
});

test('Test 3 — Large Tactical Map ([M]), Transparent Overlay & Custom Waypoint Pin', async ({
  page,
}, testInfo) => {
  const errors = await bootSector1(page);

  // Press M to open Large Tactical Map.
  await page.keyboard.press('KeyM');
  const overlay = page.getByTestId('minimap-overlay');
  await expect(overlay).toBeVisible();
  await expect(overlay).toHaveAttribute('data-mode', 'panel');

  // Verify Sector/Zone & Clearance header and interactive Legend buttons.
  await expect(page.getByTestId('minimap-overlay-sector')).toBeVisible();
  await expect(page.getByTestId('minimap-overlay-clearance')).toBeVisible();
  const legend = page.getByTestId('minimap-legend');
  await expect(legend).toBeVisible();

  const firstLegendBtn = legend.locator('button[data-testid^="minimap-legend-"]').first();
  await expect(firstLegendBtn).toBeVisible();
  await expect(firstLegendBtn).toHaveAttribute('aria-pressed', 'true');
  await firstLegendBtn.click();
  await expect(firstLegendBtn).toHaveAttribute('aria-pressed', 'false');
  await firstLegendBtn.click();
  await expect(firstLegendBtn).toHaveAttribute('aria-pressed', 'true');

  // Toggle between Full Panel and Transparent Overlay mode and back.
  const modeToggle = page.getByTestId('minimap-mode-toggle');
  await expect(modeToggle).toBeVisible();
  await modeToggle.click();
  await expect(overlay).toHaveAttribute('data-mode', 'transparent');
  await expect(modeToggle).toHaveAttribute('aria-pressed', 'true');
  await modeToggle.click();
  await expect(overlay).toHaveAttribute('data-mode', 'panel');
  await expect(modeToggle).toHaveAttribute('aria-pressed', 'false');

  // Click on the map canvas at the center (player's revealed floor hex) to place a Custom Waypoint Pin.
  const mapCanvas = page.getByTestId('minimap-overlay-canvas');
  const box = await mapCanvas.boundingBox();
  expect(box).not.toBeNull();
  if (box) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  await expect(page.getByTestId('minimap-overlay-readout')).toContainText(/WPT|HEX/i);

  // Capture Large Tactical Map with Legend + Custom Waypoint Pin.
  await captureScreenshot(page, testInfo, 'ui_improved_large_map_waypoints.png');

  // Close map and verify hidden.
  await page.getByTestId('minimap-close').click();
  await expect(overlay).toBeHidden();
  expect(errors).toEqual([]);
});

test('Test 4 — Unified 3-Column Character, Gear, Augmentations & Inventory Sheet ([I] / [C])', async ({
  page,
}, testInfo) => {
  const errors = await bootSector1(page);

  // Press C to open the unified character & inventory sheet.
  await page.keyboard.press('KeyC');
  const panel = page.getByTestId('inventory-panel');
  const sheet = page.getByTestId('unified-character-sheet');
  await expect(panel).toBeVisible();
  await expect(sheet).toBeVisible();

  // Column 1: Character & Stats (K-04 preview, Chassis Profile badge, Detailed Stats Drawer toggle).
  await expect(page.getByTestId('inv-col-character')).toBeVisible();
  await expect(page.getByTestId('inv-rig-preview')).toBeVisible();
  await expect(page.getByTestId('ucs-chassis-profile')).toBeVisible();
  await expect(page.getByTestId('ucs-chassis-profile')).toContainText('CHASSIS PROFILE:');

  const detailToggle = page.getByTestId('detailed-stats-toggle');
  const detailDrawer = page.getByTestId('detailed-stats-drawer');
  await expect(detailToggle).toBeVisible();
  await expect(detailDrawer).toBeHidden();
  await detailToggle.click();
  await expect(detailDrawer).toBeVisible();

  // Column 2: 6 Paperdoll Equipment Slots.
  const paperdoll = page.getByTestId('inv-col-paperdoll');
  await expect(paperdoll).toBeVisible();
  await expect(paperdoll.locator('.ucs-doll button.slot')).toHaveCount(6);

  // Column 3: Bag Inventory with ALL/GEAR/AUGMENTATIONS/JUNK filters + RARITY/POWER/SLOT sort + Scrip footer.
  await expect(page.getByTestId('inv-col-bag')).toBeVisible();
  await expect(page.getByTestId('bag-filter-all')).toBeVisible();
  await expect(page.getByTestId('bag-filter-gear')).toBeVisible();
  await expect(page.getByTestId('bag-filter-augmentations')).toBeVisible();
  await expect(page.getByTestId('bag-filter-junk')).toBeVisible();

  const sortBtn = page.getByTestId('bag-sort');
  await expect(sortBtn).toContainText('RARITY');
  await sortBtn.click();
  await expect(sortBtn).toContainText('POWER');
  await sortBtn.click();
  await expect(sortBtn).toContainText('SLOT');
  await sortBtn.click();
  await expect(sortBtn).toContainText('RARITY');

  await expect(page.getByTestId('inv-currency-footer')).toBeVisible();
  await expect(page.getByTestId('currency-scrip')).toBeVisible();

  // Assert zero occurrences of the word "class" in visible sheet text.
  const sheetText = await sheet.innerText();
  expect(sheetText).not.toMatch(/\bclass\b/i);

  await captureScreenshot(page, testInfo, 'ui_improved_unified_character_inventory.png');

  // Verify [I] also toggles the unified sheet closed and open again.
  await page.keyboard.press('KeyI');
  await expect(panel).toBeHidden();
  await page.keyboard.press('KeyI');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  expect(errors).toEqual([]);
});

test('Test 5 — Skill Loadout Configurator ([K] & [K] SKILLS button)', async ({ page }, testInfo) => {
  const errors = await bootSector1(page);

  // Click [K] SKILLS button on the hotbar.
  await page.getByTestId('hotbar-skills-btn').click();
  const panel = page.getByTestId('skill-loadout-panel');
  const dialog = page.getByTestId('skill-loadout-dialog');
  await expect(panel).toHaveAttribute('data-open', 'true');
  await expect(dialog).toBeVisible();

  // Verify Slots 1-4 + Primary/Secondary/Dash tiles render.
  await expect(page.getByTestId('skill-loadout-primary')).toBeVisible();
  await expect(page.getByTestId('skill-loadout-secondary')).toBeVisible();
  await expect(page.getByTestId('skill-loadout-dash')).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByTestId(`skill-loadout-slot-${i}`)).toBeVisible();
  }

  // Click an eligible skill card to open its telemetry & augmentation modifiers in the Skill Inspector.
  const eligibleCards = page.locator('[data-testid^="skill-card-"][data-eligible="true"]');
  await expect(eligibleCards.first()).toBeVisible();
  const targetCard = (await eligibleCards.count()) > 1 ? eligibleCards.nth(1) : eligibleCards.first();
  await targetCard.click();

  await expect(page.getByTestId('skill-loadout-inspector')).toBeVisible();
  await expect(page.getByTestId('skill-inspector-metrics')).not.toBeEmpty();
  await expect(page.getByTestId('skill-inspector-modifiers')).not.toBeEmpty();

  await captureScreenshot(page, testInfo, 'ui_improved_skill_loadout_configurator.png');

  // Assign/swap a slot and step a frame so the HUD store syncs.
  await page.getByTestId('skill-loadout-slot-1').click();
  await targetCard.click();
  await page.getByTestId('skill-inspector-assign').click();
  await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    g.step(2);
    await g.frame();
  });

  // Press Escape to dismiss cleanly.
  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('data-open', 'false');
  await expect(panel).toBeHidden();

  // Also verify [K] keyboard shortcut toggles it open and closed.
  await page.keyboard.press('KeyK');
  await expect(panel).toHaveAttribute('data-open', 'true');
  await page.keyboard.press('KeyK');
  await expect(panel).toHaveAttribute('data-open', 'false');

  expect(errors).toEqual([]);
});
