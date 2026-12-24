import { expect, type Page } from '@playwright/test';

/**
 * Compares the 3D picture of a scene with `tests/golden/scene-<scene>.webp`. The interface over the canvas is
 * hidden, because its place title and hints fade by wall-clock time; the 3D picture follows simulation time.
 * The tolerance is in playwright.config.ts.
 */
export async function expectGoldenScene(page: Page, scene: string): Promise<void> {
  await page.addStyleTag({ content: '#hud, #overlay { display: none !important; }' });
  // Renders once without a simulation step.
  await page.evaluate(() => window.__game?.setCamera('play'));
  // The software renderer first finishes the frames it still has in its queue.
  await expect(page).toHaveScreenshot(`scene-${scene}.webp`, { timeout: 30_000 });
}
