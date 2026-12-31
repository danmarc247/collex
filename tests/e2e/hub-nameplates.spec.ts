import { expect, test } from '@playwright/test';

test('Gameplay switches hub stations from always visible to mouse hover', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?test=1&seed=7&scene=hub&forceWebGL=1');
  await page.waitForFunction(() => window.__game?.ready);
  const frame = () =>
    page.evaluate(async () => {
      await window.__game?.frame();
    });
  await frame();
  const labels = page.locator('.hub-nameplate:visible');
  await expect(page.locator('.hub-nameplate[data-guided]')).toBeHidden();
  await expect(page.locator('[data-role=crew]').filter({ hasText: 'Sump-Deck Sweeper' })).toBeVisible();
  await expect(page.locator('.hub-nameplate[data-role=speaker]:visible').first()).toContainText('TALK');
  const fabricator = labels.filter({ hasText: 'FABRICATOR' });
  await expect(fabricator).toBeVisible();
  await expect(labels.filter({ hasText: 'Start Sector I' })).toBeVisible();
  await expect(labels.filter({ hasText: 'Sump-Deck Sweeper' })).toBeVisible();
  const bounds = await labels.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().toJSON()),
  );
  for (const [i, a] of bounds.entries()) {
    expect(a.top).toBeGreaterThan(40);
    for (const b of bounds.slice(i + 1))
      expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
  }
  const box = await fabricator.boundingBox();
  if (!box) throw new Error('Missing fabricator position');
  await page.screenshot({ path: testInfo.outputPath('always.png') });
  await page.keyboard.press('Escape');
  await frame();
  await page.getByTestId('pause-settings').click({ timeout: 5000 });
  await page.getByTestId('options-tab-gameplay').click();
  const mode = page.getByTestId('set-hubNameplates');
  await expect(mode).toHaveValue('always');
  await mode.selectOption('contextual');
  await page.getByTestId('settings-close').click();
  await page.getByTestId('pause-resume').click();
  await page.mouse.move(640, 360);
  await frame();
  await expect(labels).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('contextual.png') });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await frame();
  await expect(fabricator).toBeVisible();
});

test('the optics station identifies Dr. Solis and explains her dialogue controls', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?test=1&seed=7&scene=hub&forceWebGL=1');
  await page.waitForFunction(() => window.__game?.ready);
  await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('Missing test hooks');
    const find = () => g.probe().stations.find((s) => s.kind === 'gaffer');
    const station = find();
    if (!station) throw new Error('Missing optics station');
    for (let i = 0; i < 240 && (find()?.dist ?? 0) > 1.6; i++) {
      g.setActions({ moveTo: { x: station.x, z: station.z } });
      g.step(6);
    }
    g.setActions({ moveTo: null });
    await g.frame();
  });
  const talk = page
    .locator('.hub-nameplate[data-role=speaker]')
    .filter({ hasText: /F\s+Talk to Dr\. Maren Solis/ });
  await expect(talk).toBeVisible();
  await expect(page.getByTestId('hud-prompt')).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath('talk.png') });
  await page.evaluate(async () => {
    window.__game?.setActions({ interact: true });
    await window.__game?.frame();
  });
  await expect(talk).toBeHidden();
  await expect(page.getByTestId('story-close')).toHaveText(/(Later|Continue) \[Esc\]/);
  await expect(page.getByTestId('hud-prompt')).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath('conversation.png') });
});
