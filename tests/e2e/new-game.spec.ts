import { expect, test } from '@playwright/test';
import { idb, oldSave, type StoredSave } from './savedCharacter';

/* Owner report, 21 Dec 2026: "I started with a FULL inventory." Played in the real game, without test mode. */

test('a new unit next to an old character starts with one weapon and an empty bag', async ({ page }) => {
  test.setTimeout(240_000);
  const old = oldSave();
  await page.goto('/?forceWebGL=1');
  await page.getByTestId('title-start').waitFor({ timeout: 90000 });
  await idb(page, 'collex.save.v1', old);
  await page.reload();

  // The old character is offered as what it is.
  const start = page.getByTestId('title-start');
  await expect(start).toHaveAttribute('data-launch-mode', 'continue', { timeout: 90_000 });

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
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(500);
  const story = await idb(page, 'collex:story:slot:1');
  expect(typeof story).toBe('string');
  expect(story).not.toBe('');
});

/* Owner report, 21 Dec 2026 (Collex-dr1y): "Skip to Sector I" does not work. */
test.describe('Skip to Sector I', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('skips the tutorial on a new profile', async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto('/?forceWebGL=1');
    await page.getByTestId('title-deploy').click({ timeout: 90_000 });

    // Sector I has a clearance readout; the tutorial corridor has its banner instead.
    await expect(page.getByTestId('sector-clearance-remaining')).toBeVisible({ timeout: 90_000 });
    await expect(page.getByTestId('prologue-banner')).toBeHidden();
  });

  test('a reload right after it does not bring the tutorial back', async ({ page }) => {
    test.setTimeout(240_000);
    // Storage that ends no save while `holdSaves` is set: the level must wait for the save, because
    // building it blocks the page and a reload in between would lose the save.
    await page.addInitScript(() => {
      const own = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete');
      Object.defineProperty(IDBTransaction.prototype, 'oncomplete', {
        ...own,
        set(done: () => void) {
          const end = () => ('holdSaves' in window ? setTimeout(end, 50) : done());
          own?.set?.call(this, end);
        },
      });
    });
    await page.goto('/?forceWebGL=1');
    const deploy = page.getByTestId('title-deploy');
    await expect(deploy).toBeVisible({ timeout: 90_000 });
    await page.evaluate(() => Object.assign(window, { holdSaves: true }));
    await deploy.click();
    const status = page.getByTestId('zone-preload-status');
    await expect(status).toHaveText('GENERATING SECTOR GEOMETRY', { timeout: 60_000 });
    await page.waitForTimeout(3000);
    await expect(status).toHaveText('GENERATING SECTOR GEOMETRY', { timeout: 1 });
    await page.evaluate(() => Reflect.deleteProperty(window, 'holdSaves'));
    await expect(page.getByTestId('sector-clearance-remaining')).toBeVisible({ timeout: 90_000 });
    await expect(page.getByTestId('zone-preload-overlay')).toBeHidden({ timeout: 90_000 });
    await page.reload();
    // "New game" starts in the outpost now; for a character still in the tutorial it starts the tutorial.
    await page.getByTestId('title-start').click({ timeout: 90_000 });
    await expect(page.getByTestId('title-screen')).toBeHidden({ timeout: 30_000 });
    await expect(page.locator('.place-name')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('prologue-banner')).toBeHidden();
  });

  test('can be clicked in a short window', async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto('/?forceWebGL=1');
    // A real click: it fails when the title card clips the button and nothing scrolls to it.
    await page.getByTestId('title-deploy').click({ timeout: 90_000 });
    await expect(page.getByTestId('title-deploy')).toBeHidden({ timeout: 30_000 });
  });
});

test('credits, class selection and a fresh Zone 0 save survive the startup reset', async ({ page }, info) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.route('**/seed.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>seed</p>' }),
  );
  await page.goto('/seed.html');
  await idb(page, 'collex.save.v1', oldSave());
  await page.goto('/?forceWebGL=1&seed=7');
  await page.getByTestId('title-credits').waitFor({ timeout: 90000 });
  await page.getByTestId('intro-loader').waitFor({ state: 'detached', timeout: 90000 });
  expect(await idb(page, 'collex.save.v1')).toBeUndefined();
  await expect(page.getByTestId('title-roster')).toHaveCSS('opacity', '1');
  await expect(page.getByTestId('title-start')).toHaveAttribute('data-launch-mode', 'prologue');
  await page.screenshot({ path: info.outputPath('start.png') });
  await page.getByTestId('title-credits').click();
  await page.getByTestId('credits-back').click();
  await page.getByTestId('roster-create-0').click();
  await expect(page.getByTestId('title-start')).toBeHidden();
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
  await expect(page.getByTestId('title-start')).toHaveAttribute('data-launch-mode', 'continue', {
    timeout: 90000,
  });
  await expect(page.getByTestId('roster-active-summary')).toContainText(/arc technician/i);
});
