import { expect, type Page, test } from '@playwright/test';
import { noActions } from '../../src/sim/actions';
import { createSim, destroySim } from '../../src/sim/create';
import { type ExtendedSaveData, toSave } from '../../src/sim/save';
import { step } from '../../src/sim/step';
import { killEnemy } from '../../src/sim/systems/combat';
import { deploySector1Zone, descendSector1Floor } from '../../src/sim/systems/flow';
import type { SimInternal } from '../../src/sim/systems/internal';
import { playerDies } from '../../src/sim/systems/playerDeath';
import { Enemy } from '../../src/sim/traits';
import { idb } from './savedCharacter';

/* Played in the real game, without test mode: title screen, start, autosave. */

/** A character whose game was closed on floor 2 of Corroded Noir. */
function closedOnFloor2(died: boolean): ExtendedSaveData {
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true }) as SimInternal;
  try {
    deploySector1Zone(sim, 'corroded_noir');
    step(sim, noActions());
    for (const e of [...sim.world.query(Enemy)]) killEnemy(sim, e, false);
    sim.pendingExplosions.length = 0;
    step(sim, noActions());
    const down = descendSector1Floor(sim);
    if (!down.ok) throw new Error(down.reason);
    step(sim, noActions());
    if (died) playerDies(sim);
    return JSON.parse(JSON.stringify(toSave(sim)));
  } finally {
    destroySim(sim);
  }
}

/** Opens the title screen with this character: a save without a roster becomes slot 1. */
async function openWith(page: Page, save: unknown): Promise<void> {
  await page.goto('/?forceWebGL=1');
  await idb(page, 'collex.save.v1', save);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 90_000 });
}

const stored = async (page: Page) =>
  (await idb(page, 'collex:save:slot:0')) as (ExtendedSaveData & { resume?: unknown }) | undefined;

test('Resume: a game closed on floor 2 goes on at the start of floor 2', async ({ page }) => {
  test.setTimeout(240_000);
  const save = closedOnFloor2(false);
  await openWith(page, save);
  const start = page.getByTestId('title-start');
  await expect(start).toHaveAttribute('data-launch-mode', 'resume');
  await expect(start).toContainText('FLOOR 2');
  await start.click();
  await expect(page.getByTestId('sector-clearance-remaining')).toBeVisible({ timeout: 90_000 });
  // The floor change saves at once, with the floor and everything the character owned.
  await expect
    .poll(async () => (await stored(page))?.resume, { timeout: 60_000 })
    .toEqual({ zoneId: 'corroded_noir', floor: 2 });
  const now = await stored(page);
  expect(now?.run.level).toBe(save.run.level);
  expect(now?.run.xp).toBe(save.run.xp);
  expect(now?.inventory.equipped).toEqual(save.inventory.equipped);
});

test('No resume after death: only the outpost is offered', async ({ page }) => {
  test.setTimeout(180_000);
  await openWith(page, closedOnFloor2(true));
  await expect(page.getByTestId('title-start')).toHaveAttribute('data-launch-mode', 'continue');
});

test('Nothing readable: the data stays until the player starts over', async ({ page }) => {
  test.setTimeout(240_000);
  await openWith(page, closedOnFloor2(false));
  const broken = { v: 2, run: { level: 0 }, note: 'damaged' };
  await idb(page, 'collex:save:slot:0', broken);
  await page.reload();
  await expect(page.getByTestId('save-export')).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId('title-start')).toBeHidden();
  const download = page.waitForEvent('download');
  await page.getByTestId('save-export').click();
  expect((await download).suggestedFilename()).toBe('collex-slot-1-unreadable.json');
  expect(await stored(page)).toEqual(broken);

  await page.getByTestId('save-start-over').click();
  const reloaded = page.waitForEvent('load');
  await page.getByTestId('save-start-over').click();
  await reloaded;
  await expect.poll(async () => (await stored(page))?.run.level, { timeout: 120_000 }).toBe(1);
  expect(await idb(page, 'collex:save:slot:0.unreadable')).toEqual(broken);
});
