/**
 * The end of the campaign as a player meets it for the first time: the talks at the last gate, the button
 * into the arena, the fight with the Pale Sovereign, the way back and a restart.
 * The rules of the fight are covered by tests/unit/sim/finaleRuntime.test.ts; debug commands shorten it.
 */
import { expect, type Page, test } from '@playwright/test';
import { ROUTE, type RouteStop } from '../unit/fixtures/campaignRoute';
import { storyBeforeLastGate } from '../unit/fixtures/storyBeforeLastGate';
import { arrive, closePanel, frame, ready, toQuestion, use, walkTo, where } from './campaign';

const dialog = (page: Page) => page.getByTestId('story-dialog');
const arenaName = (page: Page) => page.locator('.place-name');

/** Lets the simulation run and shows the result once. */
const pass = (page: Page, steps: number) =>
  page.evaluate(async (n) => {
    window.__game?.step(n);
    await window.__game?.frame();
  }, steps);

/** Attacks whatever is nearest, weakened to its last health, until the gate of the arena opens. */
async function fight(page: Page): Promise<void> {
  const next = page.getByTestId('story-continue');
  await expect
    .poll(
      async () => {
        if (await next.isVisible()) await next.click();
        return page.evaluate(async () => {
          const g = window.__game;
          if (!g) throw new Error('no hooks');
          for (let i = 0; i < 20 && !g.probe().exitOpen; i++) {
            const foe = g.probe().enemy;
            g.setActions({
              commands: [{ type: 'god_mode', on: true }, { type: 'weaken_enemies' }],
              moveTo: foe && foe.dist > 1.5 ? { x: foe.x, z: foe.z } : null,
              ...(foe ? { aimX: foe.x, aimZ: foe.z } : {}),
              attack: true,
            });
            g.step(6);
          }
          g.setActions({ moveTo: null, attack: false });
          await g.frame();
          return g.probe().exitOpen;
        });
      },
      { timeout: 120_000, intervals: [0] },
    )
    .toBe(true);
}

test('first visit: talks, button, arena, Pale Sovereign, back to Outpost V, restart, free roam', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const v = ROUTE[4] as RouteStop;
  const enter = page.getByTestId('gate-finale');

  // The gate has two talks to give; the button opens after the second.
  await arrive(page, v, { cleared: 3, level: 30 }, storyBeforeLastGate());
  await use(page, 'gate');
  await expect(enter).toBeDisabled();
  await expect(page.getByTestId('gate-last')).toContainText(/Speak with the queue/);
  await closePanel(page);
  // Closing chapter 15 at its first question does not lose it.
  await walkTo(page, 'gate');
  await toQuestion(page);
  await page.keyboard.press('Escape');
  await frame(page);
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByTestId('station-panel')).toBeVisible();
  await expect(page.getByTestId('gate-last')).toContainText(/Speak with the queue/);
  await closePanel(page);
  await use(page, 'gate');
  await expect(enter).toBeEnabled();
  await enter.click();
  await expect
    .poll(async () => [await frame(page), (await where(page))[0]][1], { timeout: 90_000 })
    .not.toBe('hub');
  await expect(arenaName(page)).toHaveText('SUB-LEVEL 00 // CONDENSER PLENUM');

  // Chapter 16 opens after a few seconds and leads to the question.
  expect(await page.evaluate(() => window.__game?.probe().exitOpen)).toBe(false);
  await expect
    .poll(async () => [await pass(page, 30), await dialog(page).isVisible()][1], { timeout: 60_000 })
    .toBe(true);
  const raise = page.getByRole('button', { name: /Raise the pole-cannon/ });
  for (let i = 0; i < 30 && !(await raise.isVisible()); i++) {
    await page.getByTestId('story-continue').click();
    await frame(page);
  }
  await raise.click();
  await frame(page);

  await fight(page);
  // The closing lines stand in one talk; the names of the loot wait for its end.
  await frame(page);
  await expect(dialog(page)).toBeVisible();
  await expect(page.locator('.loot-labels')).toBeHidden();
  const next = page.getByTestId('story-continue');
  for (let i = 0; i < 20 && (await next.isVisible()); i++) {
    await next.click();
    await frame(page);
  }
  await expect(dialog(page)).toBeHidden();
  await use(page, 'exit');
  await expect
    .poll(async () => [await frame(page), await where(page)][1], { timeout: 90_000 })
    .toEqual(['hub', v.depth]);

  // A restart keeps the victory: the gate leads straight to the Pale Sovereign again.
  await page.evaluate(() => window.__game?.save());
  await page.reload();
  await ready(page);
  expect(await where(page)).toEqual(['hub', v.depth]);
  await use(page, 'gate');
  await expect(enter).toBeEnabled();
  await enter.click();
  await expect
    .poll(async () => [await frame(page), (await where(page))[0]][1], { timeout: 90_000 })
    .not.toBe('hub');
  await expect(arenaName(page)).toHaveText('SUB-LEVEL 00 // CONDENSER PLENUM');
  expect(await page.evaluate(() => window.__game?.probe().enemy?.awake)).toBe(true);
  expect(errors).toEqual([]);
});

test('chapter 15 heard without a break: the panel with the open button follows at once', async ({ page }) => {
  await arrive(page, ROUTE[4] as RouteStop, { cleared: 3, level: 30 }, storyBeforeLastGate());
  for (let talk = 0; talk < 2; talk++) {
    await use(page, 'gate');
    await expect(page.getByTestId('station-panel')).toBeVisible();
    if (talk === 0) await closePanel(page);
  }
  const enter = page.getByTestId('gate-finale');
  await expect(enter).toBeEnabled();

  // The button names the arena as its place title does, and as people call it, in one line on a small screen.
  await expect(enter).toHaveText('ENTER // SUB-LEVEL 00, THE WET ROOM (LV 30)');
  await page.setViewportSize({ width: 640, height: 360 });
  await frame(page);
  const height = (id: string) => page.getByTestId(id).evaluate((el) => el.getBoundingClientRect().height);
  expect(await height('gate-finale')).toBe(await height(`gate-zone-${(ROUTE[4] as RouteStop).zones[0].id}`));
});
