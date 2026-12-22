/**
 * The last fight as it is played: the twelve, then the Pale Sovereign with its real health through all three
 * phases, the open core, the closing lines, the reward, and a reload right after it.
 * Only the twelve are weakened. The player is invulnerable: the test walks straight at its enemy and never dodges.
 */
import { expect, type Page, test } from '@playwright/test';
import { ROUTE, type RouteStop } from '../unit/fixtures/campaignRoute';
import { storyBeforeLastGate } from '../unit/fixtures/storyBeforeLastGate';
import { arrive, closePanel, frame, ready, use, where } from './campaign';
import { idb } from './savedCharacter';

const V = ROUTE[4] as RouteStop;

/** Turns pages and closes the talk that is open, if there is one. */
async function readOn(page: Page): Promise<void> {
  const next = page.getByTestId('story-continue');
  for (let i = 0; i < 20 && (await next.isVisible()); i++) {
    await next.click();
    await frame(page);
  }
}

/** Walks at the nearest enemy and strikes for `steps`. */
const strike = (page: Page, steps: number) =>
  page.evaluate(async (n) => {
    const g = window.__game;
    if (!g) throw new Error('no hooks');
    for (let i = 0; i < n && !g.probe().exitOpen; i += 5) {
      const foe = g.probe().enemy;
      const twelve = g.snapshot().kills < 12;
      g.setActions({
        commands: [{ type: 'god_mode', on: true }, ...(twelve ? [{ type: 'weaken_enemies' as const }] : [])],
        moveTo: foe && foe.dist > 1.5 ? { x: foe.x, z: foe.z } : null,
        ...(foe ? { aimX: foe.x, aimZ: foe.z } : {}),
        attack: true,
        skill1: i % 20 === 0,
        skill2: i % 20 === 5,
        skill3: i % 20 === 10,
        skill4: i % 20 === 15,
      });
      g.step(5);
    }
    g.setActions({ moveTo: null, attack: false, skill1: false, skill2: false, skill3: false, skill4: false });
    await g.frame();
    return { kills: g.snapshot().kills, open: g.probe().exitOpen };
  }, steps);

test('the whole last fight with the real health of the Pale Sovereign, player invulnerable; a reload stands in Outpost V', async ({
  page,
}) => {
  test.setTimeout(330_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await arrive(
    page,
    V,
    { cleared: 3, level: 30, loadout: { weapon: 'shotgun', tier: 3 } },
    storyBeforeLastGate(),
  );
  await use(page, 'gate');
  await closePanel(page);
  await use(page, 'gate');
  await page.getByTestId('gate-finale').click();
  await expect
    .poll(async () => [await frame(page), (await where(page))[0]][1], { timeout: 90_000 })
    .not.toBe('hub');

  // Chapter 16 up to the raised weapon.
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
  await readOn(page);
  await page.getByRole('button', { name: /Raise the pole-cannon/ }).click();
  await frame(page);
  await readOn(page);

  // The twelve, then the entrance as a talk.
  await expect
    .poll(async () => (await strike(page, 60)).kills, { timeout: 90_000, intervals: [0] })
    .toBeGreaterThanOrEqual(12);
  await frame(page);
  await expect(dialog).toBeVisible();
  await readOn(page);
  await frame(page);

  const pip = page.locator('[data-testid^="boss-hud-pip-"][data-active="true"]');
  const health = async () =>
    Number((await page.getByTestId('boss-hud-hp-value').textContent())?.split('/')[0]);
  const full = await health();
  expect(full).toBeGreaterThan(5000);
  const phases: string[] = [];
  let boxes = 0;
  let last = full;
  for (let i = 0; i < 400; i++) {
    const { open } = await strike(page, 60);
    if (open) break;
    if (await pip.first().isVisible()) {
      const now = (await pip.last().textContent()) ?? '';
      if (phases.at(-1) !== now) phases.push(now);
      last = await health();
      if (last > 1) boxes = Math.max(boxes, await page.locator('.bark:visible').count());
    }
  }
  expect(phases).toEqual(['1', '2', '3']);
  expect(last).toBeLessThan(full * 0.4);
  expect(boxes).toBeLessThanOrEqual(1);

  // The closing lines first, then the reward.
  await frame(page);
  await expect(dialog).toBeVisible();
  await expect(page.locator('.loot-labels')).toBeHidden();
  await readOn(page);
  await expect(dialog).toBeHidden();
  for (let i = 0; i < 3; i++) await frame(page);
  await expect(page.locator('.loot-labels')).toBeVisible();
  expect(await page.locator('.loot-labels > *').count()).toBeGreaterThan(0);

  // Nothing saved by hand: the ending itself is saved, and resuming stands in Outpost V.
  await expect
    .poll(
      async () =>
        ((await idb(page, 'collex.save.v1')) as { finaleBossDefeated?: boolean }).finaleBossDefeated,
    )
    .toBe(true);
  await page.reload();
  await ready(page);
  expect(await where(page)).toEqual(['hub', V.depth]);
  await use(page, 'gate');
  await expect(page.getByTestId('gate-finale')).toBeEnabled();
  expect(errors).toEqual([]);
});
