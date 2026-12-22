import { expect, test } from '@playwright/test';
import { createSim, destroySim } from '../../src/sim/create';
import { toSave } from '../../src/sim/save';
import { advancePrologueEvent, deployPrologueZone0 } from '../../src/sim/systems/flow';
import { PROLOGUE_MOVE_THRESHOLD_METERS } from '../../src/sim/systems/prologueOnboarding';
import { saveAt } from '../unit/fixtures/campaignRoute';
import { idb } from './savedCharacter';

function corridor() {
  const sim = createSim({ scene: 'hub', seed: 7 });
  try {
    deployPrologueZone0(sim);
    advancePrologueEvent(sim, { type: 'move', distanceMeters: PROLOGUE_MOVE_THRESHOLD_METERS });
    return toSave(sim);
  } finally {
    destroySim(sim);
  }
}
for (const state of ['unfinished prologue', 'completed finale']) {
  test(`Continue loads the saved character without offering a floor after ${state}`, async ({ page }) => {
    test.setTimeout(180000);
    const prologue = state === 'unfinished prologue';
    const save = prologue ? corridor() : saveAt(4, { cleared: 3, level: 30, finaleBossDefeated: true });
    await page.goto('/?forceWebGL=1');
    await idb(page, 'collex.save.v1', JSON.parse(JSON.stringify(save)));
    await page.reload();
    const start = page.getByTestId('title-start');
    await expect(start).toHaveAttribute('data-launch-mode', 'continue', { timeout: 60000 });
    await expect(page.getByRole('button', { name: /resume.*(floor|zone)/i })).toHaveCount(0);
    await start.click();
    const overlay = page.getByTestId('zone-preload-overlay');
    await expect(overlay).toBeVisible({ timeout: 15000 });
    await expect(overlay).toBeHidden({ timeout: 90000 });
    await expect(page.getByTestId('dock-level')).toHaveText(prologue ? 'LV01' : 'LV30');
    if (prologue) await expect(page.getByTestId('prologue-banner')).toHaveAttribute('data-step', 'dash');
    else await expect(page.locator('.place-name')).toContainText(/OUTPOST/i);
  });
}
