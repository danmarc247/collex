import { expect, test } from '@playwright/test';
import { saveAt } from '../unit/fixtures/campaignRoute';
import { firstLaunch } from './gameBoot';
import { idb } from './savedCharacter';

test('selecting a character resumes its saved floor without a destination prompt', async ({ page }) => {
  test.setTimeout(180000);
  const save = saveAt(0, { level: 8 });
  save.resume = { zoneId: 'corroded_noir', floor: 3 };
  await firstLaunch(page);
  await page.getByTestId('title-roster').waitFor({ timeout: 60000 });
  await idb(page, 'collex.save.v1', JSON.parse(JSON.stringify(save)));
  await page.reload();
  await page.getByTestId('roster-select-0').click({ timeout: 60000 });
  await expect(page.getByTestId('dock-level')).toHaveText('LV08', { timeout: 90000 });
  await expect
    .poll(async () => ((await idb(page, 'collex:save:slot:0')) as { resume?: unknown } | undefined)?.resume, {
      timeout: 60000,
    })
    .toEqual(save.resume);
  await expect(page.getByTestId('zone-preload-overlay')).toBeHidden({ timeout: 90000 });
  await expect(page.locator('.place-name')).toContainText(/CORRODED NOIR/i);
});
