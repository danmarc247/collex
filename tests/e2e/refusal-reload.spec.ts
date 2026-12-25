import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import {
  createCharacterInSlot,
  createEmptyRoster,
  ROSTER_STORAGE_KEY,
} from '../../src/game/contracts/rosterStorage';
import { createNarrator } from '../../src/game/story/narrator';
import { createSim, destroySim } from '../../src/sim/create';
import { toSave } from '../../src/sim/save';
import { enterFinale } from '../../src/sim/systems/finaleRuntime';
import { saveAt } from '../unit/fixtures/campaignRoute';
import { firstLaunch } from './gameBoot';
import { idb } from './savedCharacter';

test('a saved refusal continues at Outpost V without another Collapse', async ({ page }) => {
  test.setTimeout(180000);
  const sim = createSim({ scene: 'hub', seed: 7, save: saveAt(4, { cleared: 3, level: 30 }) });
  const narrator = createNarrator(await readFile('public/story/collex.json', 'utf8'), 7, null);
  enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
  narrator.speakKnot(sim, 'chapter_16_sovereign_silence');
  narrator.choose?.(0);
  expect(narrator.ending?.()).toBe('quiet');
  const story = narrator.save();
  const save = toSave(sim);
  destroySim(sim);
  expect(story).toBeTruthy();
  await firstLaunch(page);
  await page.getByTestId('title-roster').waitFor({ timeout: 60000 });
  const roster = createCharacterInSlot(createEmptyRoster(), 0, {
    fresh: false,
    unitLevel: 30,
    sectorClearedCount: 15,
  });
  await page.evaluate(
    ([key, value]) => {
      localStorage.setItem(key, value);
      localStorage.setItem('endings', JSON.stringify(['quiet']));
    },
    [ROSTER_STORAGE_KEY, JSON.stringify(roster)] as const,
  );
  await idb(page, 'collex:save:slot:0', JSON.parse(JSON.stringify(save)));
  await idb(page, 'collex:story:slot:0', story);
  await page.reload();
  const resume = page.getByTestId('roster-select-0');
  await expect(resume).toHaveAttribute('data-autosave', 'saved', { timeout: 60000 });
  await expect(page.getByTestId('roster-create-1')).toBeVisible();
  await resume.click();
  await expect(page.locator('.place-name')).toContainText('OUTPOST V', { timeout: 90000 });
  await expect(page.getByTestId('dock-level')).toHaveText('LV30');
  await expect(page.getByTestId('zone-preload-overlay')).toBeHidden({ timeout: 90000 });
  await expect(page.getByTestId('hud-root')).toHaveAttribute('data-collapse', 'off');
  expect(await page.evaluate(() => localStorage.getItem('endings'))).toBe('["quiet"]');
});
