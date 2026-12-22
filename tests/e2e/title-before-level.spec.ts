import { expect, type Page, test } from '@playwright/test';
import { idb, oldSave } from './savedCharacter';

/* Owner, 22 Dec 2026: "improve performance by deferred loading but without pop ins". Real game, no test mode. */

/** Level textures requested so far, and whether each was a background download. */
async function levelFiles(page: Page): Promise<{ path: string; kind: string }[]> {
  return page.evaluate(() =>
    (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter((e) => /assets\/(textures|props|characters|landmarks|bosses)\//.test(e.name))
      .map((e) => ({ path: new URL(e.name).pathname, kind: e.initiatorType })),
  );
}

test('the title appears without a level, and the start builds it behind the loading screen', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.goto('/?forceWebGL=1');
  const start = page.getByTestId('roster-create-0');
  await expect(start).toBeVisible({ timeout: 90_000 });

  // Only background downloads: a level view would load its textures as images.
  expect((await levelFiles(page)).filter((f) => f.kind === 'img')).toEqual([]);
  await expect.poll(async () => (await levelFiles(page)).length, { timeout: 60_000 }).toBeGreaterThan(0);

  await start.click();
  await page.getByTestId('roster-create-confirm').click();
  const cover = page.getByTestId('zone-preload-overlay');
  await expect(cover).toBeVisible({ timeout: 60_000 });
  await expect(cover).toBeHidden({ timeout: 120_000 });
  const images = (await levelFiles(page)).filter((f) => f.kind === 'img');
  expect(images.length).toBeGreaterThan(0);

  // Nothing of this level arrives after it is shown.
  await page.waitForTimeout(3000);
  expect((await levelFiles(page)).filter((f) => f.kind === 'img')).toHaveLength(images.length);
});

test('a saved character arrives in the outpost with the arrival effect, after the loading screen', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.goto('/?forceWebGL=1');
  await page.getByTestId('title-roster').waitFor({ timeout: 90_000 });
  await idb(page, 'collex.save.v1', oldSave());
  await page.reload();
  const start = page.getByTestId('roster-select-0');
  await expect(start).toBeVisible({ timeout: 90_000 });
  await start.click();

  await expect(page.getByTestId('zone-preload-overlay')).toBeVisible({ timeout: 60_000 });
  const effect = page.getByTestId('orbital-transition-overlay');
  expect(await effect.getAttribute('data-glitch-variant')).toBeNull();
  await expect(effect).toHaveAttribute('data-glitch-variant', /.+/, { timeout: 120_000 });
});
