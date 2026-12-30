import { expect, test } from '@playwright/test';
import { firstLaunch } from './gameBoot';
import { idb, oldSave, type StoredSave } from './savedCharacter';

/* Owner report, 21 Dec 2026: "I started with a FULL inventory." Played in the real game, without test mode. */

test('a new unit next to an old character starts with one weapon and an empty bag', async ({ page }) => {
  test.setTimeout(240_000);
  const old = oldSave();
  await firstLaunch(page);
  await page.getByTestId('title-roster').waitFor({ timeout: 90000 });
  await idb(page, 'collex.save.v1', old);
  await page.reload();

  // The old character is offered as what it is.
  await expect(page.getByTestId('roster-select-0')).toBeVisible({ timeout: 90000 });

  await page.getByTestId('roster-create-1').click();
  const reloaded = page.waitForEvent('load');
  await page.getByTestId('roster-create-confirm').click();
  await reloaded;

  // The page starts the tutorial by itself; the first autosave shows what the character owns.
  await expect
    .poll(async () => (await idb(page, 'collex:save:slot:1')) !== undefined, { timeout: 120_000 })
    .toBe(true);
  const { inventory } = (await idb(page, 'collex:save:slot:1')) as StoredSave;
  expect(inventory.items).toEqual([]);
  expect(inventory.stims).toBe(0);
  expect(inventory.currencies.scrip).toBe(0);
  const worn = Object.values(inventory.equipped).filter((item) => item !== null);
  expect(worn.map((item) => item.base)).toEqual(['rebar_halberd']);

  expect(await idb(page, 'collex.save.v1')).toEqual(old);
  expect(await idb(page, 'collex:save:slot:0')).toBeUndefined();

  // Saves with nothing new to tell (here: the tab is hidden twice) keep the stored story (Collex-dl16).
  const readSaveRevision = async () => {
    const rev = (await idb(page, 'collex:save:slot:1.rev')) as { token?: string } | undefined;
    const count = Number(rev?.token?.split(':').at(-1));
    return Number.isFinite(count) ? count : 0;
  };
  const writesBefore = await readSaveRevision();
  expect(writesBefore).toBeGreaterThan(0);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(readSaveRevision).toBeGreaterThanOrEqual(writesBefore + 2);
  const story = await idb(page, 'collex:story:slot:1');
  expect(typeof story).toBe('string');
  expect(story).not.toBe('');

  // One click switches back to the older character, with no second launch decision.
  await page.reload();
  const older = page.getByTestId('roster-select-0');
  await expect(older).toBeVisible({ timeout: 90000 });
  await Promise.all([page.waitForEvent('load'), older.click()]);
  await expect(page.getByTestId('orbital-transition-overlay')).toHaveAttribute('data-glitch-variant', /.+/, {
    timeout: 90000,
  });
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect
    .poll(
      async () =>
        ((await idb(page, 'collex:save:slot:0')) as StoredSave | undefined)?.inventory.currencies.scrip,
    )
    .toBe(500);
  expect(((await idb(page, 'collex:save:slot:1')) as StoredSave).inventory.currencies.scrip).toBe(0);
});

test('a short window still allows character creation, cancellation and play', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await firstLaunch(page);
  const empty = page.getByTestId('roster-create-5');
  await empty.click({ timeout: 90000 });
  await page.getByTestId('roster-create-cancel').click();
  await expect(empty).toBeVisible();
  await empty.click();
  await page.getByTestId('roster-create-confirm').click();
  await expect(page.getByTestId('prologue-banner')).toBeVisible({ timeout: 90000 });
});

test('credits, class selection and a fresh Zone 0 save survive the startup reset', async ({ page }, info) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.route('**/seed.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>seed</p>' }),
  );
  await page.goto('/seed.html');
  await idb(page, 'collex.save.v1', oldSave());
  await firstLaunch(page, '/?forceWebGL=1&seed=7');
  await page.getByTestId('title-credits').waitFor({ timeout: 90000 });
  await page.getByTestId('intro-loader').waitFor({ state: 'detached', timeout: 90000 });
  expect(await idb(page, 'collex.save.v1')).toBeUndefined();
  // The fade runs on drawn frames, and a busy software renderer draws few of them.
  await expect(page.getByTestId('title-roster')).toHaveCSS('opacity', '1', { timeout: 45000 });
  await expect(page.getByTestId('title-start')).toHaveCount(0);
  await expect(page.getByTestId('title-deploy')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('start.png') });
  await page.getByTestId('title-credits').click();
  await page.getByTestId('credits-back').click();
  await page.getByTestId('roster-create-0').click();
  await expect(page.getByTestId('title-start')).toBeHidden();
  await expect(page.getByTestId('roster-profile-arc_technician')).toBeHidden();
  await page.getByTestId('roster-options').locator('summary').click();
  await page.getByTestId('roster-profile-arc_technician').click();
  await expect(page.getByTestId('title-roster')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: info.outputPath('class.png') });
  await page.getByTestId('roster-create-confirm').click();
  await expect(page.getByTestId('prologue-banner')).toBeVisible({ timeout: 90000 });
  await expect
    .poll(
      async () =>
        ((await idb(page, 'collex:save:slot:0')) as { chassisProfile?: string } | undefined)?.chassisProfile,
      { timeout: 45000 },
    )
    .toBe('arc_technician');
  await page.reload();
  const saved = page.getByTestId('roster-select-0');
  await expect(saved).toBeVisible({ timeout: 90000 });
  await expect(page.getByTestId('roster-active-summary')).not.toContainText(/arc technician/i);
  await saved.click();
  await expect(page.getByTestId('prologue-banner')).toBeVisible({ timeout: 90000 });
  await expect(page.getByTestId('zone-preload-overlay')).toBeHidden({ timeout: 90000 });
  await expect(page.getByTestId('title-screen')).toBeHidden();
});
