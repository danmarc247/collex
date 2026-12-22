/**
 * The other end of the campaign: the player does not swing. The ending skips the Pale Sovereign, the
 * interface melts, the Collapse runs, and the character is still there afterwards.
 */
import { expect, type Page, test } from '@playwright/test';
import { ROUTE, type RouteStop } from '../unit/fixtures/campaignRoute';
import { storyBeforeLastGate } from '../unit/fixtures/storyBeforeLastGate';
import { arrive, closePanel, frame, ready, toQuestion, use, where } from './campaign';

const V = ROUTE[4] as RouteStop;
const place = (page: Page) => page.locator('.place-name');

async function enterArena(page: Page): Promise<void> {
  await use(page, 'gate');
  const enter = page.getByTestId('gate-finale');
  // After its talk the gate opens its own panel; the button waits for the second talk.
  await expect(enter).toBeVisible();
  if (!(await enter.isEnabled())) {
    await closePanel(page);
    await use(page, 'gate');
    await expect(enter).toBeEnabled();
  }
  await enter.click();
  await expect
    .poll(async () => [await frame(page), (await where(page))[0]][1], { timeout: 90_000 })
    .not.toBe('hub');
}

test('refusal: notice, last words, melt, Collapse; the reload finds the character in Outpost V', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await arrive(page, V, { cleared: 3, level: 30, friction: 40 }, storyBeforeLastGate());
  await enterArena(page);

  // HUD relabel, only on this stage.
  await expect(place(page)).toHaveText('SUB-LEVEL 00 // CONDENSER PLENUM');
  await expect(page.locator('.minimap-radar-wrap')).toBeHidden();

  // The question says what refusing costs.
  const dialog = page.getByTestId('story-dialog');
  await expect
    .poll(
      async () => {
        await page.evaluate(() => window.__game?.step(30));
        await frame(page);
        return dialog.isVisible();
      },
      { timeout: 60_000 },
    )
    .toBe(true);
  await toQuestion(page);
  await expect(dialog).toContainText('REFUSE TO FIGHT: this ending skips the Pale Sovereign');
  await page.getByRole('button', { name: /Do not swing/ }).click();
  await frame(page);
  await frame(page);

  // The last words, then the closing lines, which stay until they are closed.
  await toQuestion(page);
  await page.getByTestId('story-choice-0').click();
  await frame(page);
  await frame(page);
  const overlay = page.getByTestId('collapse-overlay');
  await expect(overlay).toHaveAttribute('data-phase', 'idle');
  const next = page.getByTestId('story-continue');
  for (let i = 0; i < 40 && (await next.isVisible()); i++) {
    await next.click();
    await frame(page);
  }
  // The readout unravels for 120 steps, then holds a single cursor for 60.
  const text = overlay.locator('.refusal-text');
  await expect(overlay).toHaveAttribute('data-phase', 'hex');
  await expect(text).toBeVisible();
  await expect(text).toHaveText(/^[0-9A-F].+ADRENALINE BUFFER$/);
  await page.evaluate(() => window.__game?.step(120));
  await frame(page);
  await expect(overlay).toHaveAttribute('data-phase', 'cursor');
  await expect(text).toHaveText('>');
  await page.evaluate(() => window.__game?.step(60));
  await frame(page);
  await expect(overlay).toHaveAttribute('data-phase', 'running');
  await expect(text).toBeHidden();
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();

  // Reload mid-collapse: Outpost V, no second Collapse, free roam, no boss kill.
  await page.reload();
  await ready(page);
  expect(await where(page)).toEqual(['hub', V.depth]);
  for (let i = 0; i < 5; i++) await frame(page);
  await expect(overlay).toHaveAttribute('data-phase', 'idle');
  await expect(overlay).toBeHidden();
  await enterArena(page);
  expect(await page.evaluate(() => window.__game?.probe().enemy?.awake)).toBe(true);
  expect(await page.evaluate(() => window.__game?.probe().exitOpen)).toBe(false);
  expect(errors).toEqual([]);
});
