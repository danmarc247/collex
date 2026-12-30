import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import {
  createCharacterInSlot,
  createEmptyRoster,
  ROSTER_STORAGE_KEY,
} from '../../src/game/contracts/rosterStorage';
import { RESET_MARKER } from '../../src/game/storage';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { toSave } from '../../src/sim/save';
import { advancePrologueEvent, deployPrologueZone0, deploySector1Zone } from '../../src/sim/systems/flow';
import { playerDies } from '../../src/sim/systems/playerDeath';
import { PROLOGUE_MOVE_THRESHOLD_METERS } from '../../src/sim/systems/prologueOnboarding';
import { saveAt } from '../unit/fixtures/campaignRoute';
import { firstLaunch } from './gameBoot';
import { idb } from './savedCharacter';

/** A level 8 character that has learned the skills, so its whole dock is there. */
const taught = () => ({ ...saveAt(0, { level: 8 }), seenBeatIds: ['teach_scrap', 'teach_skills'] });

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
    await firstLaunch(page);
    await page.getByTestId('title-roster').waitFor({ timeout: 60000 });
    await idb(page, 'collex.save.v1', JSON.parse(JSON.stringify(save)));
    await page.reload();
    const start = page.getByTestId('roster-select-0');
    await expect(start).toHaveAttribute('data-autosave', 'saved', { timeout: 60000 });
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
test('a saved third floor resumes directly from the character slot', async ({ page }) => {
  test.setTimeout(180000);
  const save = { ...taught(), resume: { zoneId: 'corroded_noir', floor: 3 } };
  await firstLaunch(page);
  await page.getByTestId('title-roster').waitFor({ timeout: 60000 });
  await idb(page, 'collex.save.v1', JSON.parse(JSON.stringify(save)));
  await page.reload();
  const resume = page.getByTestId('roster-select-0');
  await expect(resume).toHaveAttribute('data-autosave', 'saved', { timeout: 30000 });
  await expect(page.getByRole('button', { name: /return to outpost/i })).toHaveCount(0);
  await resume.click();
  await expect(page.getByTestId('dock-level')).toHaveText('LV08', { timeout: 90000 });
  await expect(page.getByTestId('hotbar-skills-btn')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.dock-hotbar .dock-skill:visible')).toHaveCount(4);
  await expect
    .poll(async () => ((await idb(page, 'collex:save:slot:0')) as { resume?: unknown } | undefined)?.resume, {
      timeout: 60000,
    })
    .toEqual(save.resume);
});

for (const valid of [true, false]) {
  test(
    valid
      ? 'restore notice names the recovered level and age'
      : 'unreadable saves stay intact while exporting and require an explicit restart',
    async ({ page }) => {
      const roster = createCharacterInSlot(createEmptyRoster(), 0, { fresh: false, unitLevel: 7 });
      const slot = roster.slots[0];
      if (!slot) throw new Error('missing slot');
      const saved = saveAt(0, { level: 6 });
      const broken = { ...saved, run: { ...saved.run, level: 0 } };
      const copy = {
        owner: `${slot.id}|${slot.lastPlayedAt}`,
        savedAt: Date.now() - 5 * 60000,
        save: valid ? saved : broken,
      };
      const key = 'collex:save:slot:0';
      await page.route('**/seed.html', (route) => route.fulfill({ contentType: 'text/html', body: 'seed' }));
      await page.goto('/seed.html');
      await page.evaluate((key) => localStorage.setItem(key, '1'), RESET_MARKER);
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [
        ROSTER_STORAGE_KEY,
        JSON.stringify(roster),
      ] as const);
      await idb(page, key, broken);
      await idb(page, `${key}.bak1`, copy);
      await idb(page, `${key}.bak2`, { ...copy, save: broken });
      await firstLaunch(page);
      const notice = page.getByTestId('save-notice');
      await expect(notice).toBeVisible({ timeout: 90_000 });
      if (valid) {
        await expect(notice).toContainText(/level 6/i);
        await expect(notice).toContainText(/5 min/i);
        await notice.getByRole('button', { name: 'OK' }).click();
        await expect(page.getByTestId('roster-select-0')).toBeVisible();
      } else {
        const download = page.waitForEvent('download');
        await notice.getByRole('button', { name: /export/i }).click();
        const file = await download;
        expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toMatchObject({
          current: broken,
          copies: [copy, { ...copy, save: broken }],
        });
        expect(await idb(page, key)).toEqual(broken);
        await page.keyboard.press('Escape');
        await page.getByTestId('roster-select-0').click();
        await expect(notice).toBeVisible();
        expect(await idb(page, key)).toEqual(broken);
        await notice.getByRole('button', { name: /start over/i }).click();
        await expect(page.getByTestId('roster-select-0')).toHaveAttribute('data-autosave', 'new', {
          timeout: 60000,
        });
      }
    },
  );
}
test('switching to a different character enters its outpost and preserves the first saved floor', async ({
  page,
}) => {
  test.setTimeout(150000);
  const roster = createCharacterInSlot(
    createCharacterInSlot(createEmptyRoster(), 1, { fresh: false, unitLevel: 4 }),
    0,
    { fresh: false, unitLevel: 8 },
  );
  await page.route('**/seed.html', (route) => route.fulfill({ contentType: 'text/html', body: 'seed' }));
  await page.goto('/seed.html');
  await page.evaluate((key) => localStorage.setItem(key, '1'), RESET_MARKER);
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [
    ROSTER_STORAGE_KEY,
    JSON.stringify(roster),
  ] as const);
  await idb(page, 'collex:save:slot:0', {
    ...saveAt(0, { level: 8 }),
    resume: { zoneId: 'corroded_noir', floor: 3 },
  });
  await idb(page, 'collex:save:slot:1', saveAt(0, { level: 4 }));
  await firstLaunch(page);
  await page.getByTestId('roster-select-1').click({ timeout: 30000 });
  await expect(page.getByTestId('dock-level')).toHaveText('LV04', { timeout: 90000 });
  expect(await idb(page, 'collex:save:slot:0')).toMatchObject({
    resume: { zoneId: 'corroded_noir', floor: 3 },
  });
  await expect(page.locator('.place-name')).toContainText(/OUTPOST/i);
});
test('a death in a campaign zone returns to the outpost without a floor offer', async ({ page }) => {
  test.setTimeout(150000);
  const sim = createSim({ scene: 'hub', seed: 7, save: taught() }) as SimInternal;
  try {
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    expect(toSave(sim)).toHaveProperty('resume.zoneId', 'corroded_noir');
    playerDies(sim);
    await firstLaunch(page);
    await page.getByTestId('title-roster').waitFor({ timeout: 60000 });
    await idb(page, 'collex.save.v1', JSON.parse(JSON.stringify(toSave(sim))));
  } finally {
    destroySim(sim);
  }
  await page.reload();
  const start = page.getByTestId('roster-select-0');
  await expect(start).toHaveAttribute('data-autosave', 'saved', { timeout: 60000 });
  await expect(page.getByRole('button', { name: /resume.*floor/i })).toHaveCount(0);
  await start.click();
  await expect(page.getByTestId('dock-level')).toHaveText('LV08', { timeout: 90000 });
  await expect(page.getByTestId('hotbar-skills-btn')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.dock-hotbar .dock-skill:visible')).toHaveCount(4);
  await expect(page.locator('.place-name')).toContainText(/OUTPOST/i);
});
