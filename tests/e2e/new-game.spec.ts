import { expect, type Page, test } from '@playwright/test';
import { createSim, destroySim } from '../../src/sim/create';
import { toSave } from '../../src/sim/save';
import { Inventory } from '../../src/sim/traits';

/* Owner report, 21 Dec 2026: "I started with a FULL inventory." Played in the real game, without test mode. */

interface StoredSave {
  inventory: {
    items: unknown[];
    equipped: Record<string, { base: string } | null>;
    stims: number;
    currencies: { scrip: number };
  };
}

/** A returning player: 12 items, worn boots, 3 stims and 500 Scrip, saved before the roster existed. */
function oldSave(): StoredSave {
  const sim = createSim({ seed: 7, scene: 'hub' });
  const inv = sim.world.get(Inventory);
  const weapon = inv?.equipped.weapon;
  if (!inv || !weapon) throw new Error('no starter weapon');
  for (let i = 0; i < 12; i++) inv.items.push({ ...structuredClone(weapon), id: inv.nextId++ });
  inv.stims = 3;
  inv.currencies.scrip = 500;
  const save = JSON.parse(JSON.stringify(toSave(sim))) as StoredSave;
  destroySim(sim);
  return save;
}

/** Reads or writes one key of the store that idb-keyval uses. */
function idb(page: Page, key: string, value?: unknown): Promise<unknown> {
  return page.evaluate(
    ([k, v]) =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open('keyval-store');
        open.onupgradeneeded = () => open.result.createObjectStore('keyval');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const store = open.result.transaction('keyval', 'readwrite').objectStore('keyval');
          const req = v === undefined ? store.get(k) : store.put(v, k);
          req.onsuccess = () => {
            open.result.close();
            resolve(v === undefined ? req.result : null);
          };
          req.onerror = () => reject(req.error);
        };
      }),
    [key, value] as const,
  );
}

test('a new unit next to an old character starts with one weapon and an empty bag', async ({ page }) => {
  test.setTimeout(240_000);
  const old = oldSave();
  await page.goto('/?forceWebGL=1');
  await idb(page, 'collex.save.v1', old);
  await page.reload();

  // The old character is offered as what it is.
  const start = page.getByTestId('title-start');
  await expect(start).toHaveAttribute('data-launch-mode', 'continue', { timeout: 90_000 });

  await page.getByTestId('roster-create-1').click();
  await page.getByTestId('roster-create-confirm').click();
  await expect(start).toHaveAttribute('data-launch-mode', 'prologue');
  const reloaded = page.waitForEvent('load');
  await start.click();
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
    await page.goto('/?forceWebGL=1');
    await page.getByTestId('title-deploy').click({ timeout: 90_000 });
    await expect(page.getByTestId('sector-clearance-remaining')).toBeVisible({ timeout: 90_000 });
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
