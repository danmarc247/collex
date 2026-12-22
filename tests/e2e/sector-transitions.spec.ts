/**
 * Every Sector change of the campaign through the real gate panel, with a save and a restart.
 * The rules behind the gates are covered over all Zones and floors by
 * tests/unit/sim/sectorTransitions.test.ts; this file proves that a player can reach them.
 */
import { expect, type Page, test } from '@playwright/test';
import { ROUTE, type RouteStop, type SaveOptions, saveAt } from '../unit/fixtures/campaignRoute';

const URL = '/?test=1&seed=7&forceWebGL=1&save=1';

/** Stores a character before the game loads, so that the first boot already finds it. */
async function seed(page: Page, save: unknown): Promise<void> {
  await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<p>seed</p>' }));
  await page.goto('/seed.html');
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('keyval-store');
        open.onupgradeneeded = () => open.result.createObjectStore('keyval');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const put = open.result.transaction('keyval', 'readwrite').objectStore('keyval');
          const req = put.put(value, 'collex.save.v1');
          req.onsuccess = () => {
            open.result.close();
            resolve();
          };
          req.onerror = () => reject(req.error);
        };
      }),
    save,
  );
}

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    { timeout: 90_000 },
  );
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();
}

const frame = (page: Page) => page.evaluate(() => window.__game?.frame());

const where = (page: Page) =>
  page.evaluate(() => {
    const s = window.__game?.snapshot();
    return [s?.scene, s?.depth];
  });

/** Walks to a station and interacts, answers whatever its operator says, and closes the finished talk. */
async function use(page: Page, kind: string): Promise<void> {
  await page.evaluate(async (wanted) => {
    const g = window.__game;
    if (!g) throw new Error('no hooks');
    const find = () => g.probe().stations.find((s) => s.kind === wanted);
    const target = find();
    if (!target) throw new Error(`no ${wanted}`);
    for (let n = 0; n < 400 && (find()?.dist ?? 0) >= 1.6; n++) {
      g.setActions({ moveTo: { x: target.x, z: target.z } });
      g.step(6);
    }
    g.setActions({ moveTo: null, interact: true });
    await g.frame();
    g.setActions({ interact: false });
    await g.frame();
  }, kind);
  const choice = page.getByTestId(/^story-(continue|choice-0)$/);
  for (let i = 0; i < 20 && (await choice.isVisible()); i++) {
    await choice.click();
    await frame(page);
    await frame(page);
  }
  if (await page.getByTestId('story-dialog').isVisible()) {
    await page.keyboard.press('Escape');
    await frame(page);
    await frame(page);
  }
}

async function closePanel(page: Page): Promise<void> {
  const panel = page.getByTestId('station-panel');
  if (!(await panel.isVisible())) return;
  await panel.getByRole('button', { name: /close/i }).first().click();
  await frame(page);
}

/** Boots a character that stands in the outpost of `stop`. */
async function arrive(page: Page, stop: RouteStop, o: SaveOptions): Promise<void> {
  await seed(page, saveAt(stop.depth, o));
  await page.goto(URL);
  await ready(page);
  expect(await where(page)).toEqual(['hub', stop.depth]);
}

/** Everything a restart must not change, read from the stored save. */
const stored = (page: Page) =>
  page.evaluate(async () => {
    await window.__game?.save();
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const open = indexedDB.open('keyval-store');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const get = open.result.transaction('keyval').objectStore('keyval').get('collex.save.v1');
        get.onsuccess = () => {
          open.result.close();
          const { run, inventory, sector2Progress, sector3Progress } = get.result;
          resolve({ run, inventory, sector2Progress, sector3Progress });
        };
      };
    });
  });

for (const stop of ROUTE.slice(0, 4)) {
  const next = ROUTE[stop.depth + 1] as RouteStop;

  test(`${stop.name} to ${next.name}: closed with a reason, signed, travelled, played, restarted`, async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    const onward = page.getByTestId(`gate-hub-${next.hub}`);
    const transit = page.getByTestId('gate-hub-transit');

    // Two of three Zones clear: closed, and the panel says so.
    await arrive(page, stop, { cleared: 2 });
    await use(page, 'gate');
    await expect(onward).toBeDisabled();
    await expect(transit).toContainText(/Clear all three zones/i);
    await expect(page.getByTestId(`gate-zone-${stop.zones[2].id}`)).toBeEnabled();

    // All clear: the operator signs, then the gate leads to the next outpost.
    await arrive(page, stop, { cleared: 3 });
    if (stop.signsAt === 'supervisor') {
      await use(page, 'gate');
      await expect(onward).toBeDisabled();
      await expect(transit).toContainText(/still has to sign/i);
      await closePanel(page);
      for (let i = 0; i < 6; i++) {
        await use(page, 'supervisor');
        await closePanel(page);
      }
    }
    await use(page, 'gate');
    await expect(onward).toBeEnabled();
    await onward.click();
    await expect
      .poll(async () => [await frame(page), await where(page)][1], { timeout: 90_000 })
      .toEqual(['hub', next.depth]);

    // The new outpost offers its own Zones, the first one open.
    await use(page, 'gate');
    await expect(page.getByTestId(`gate-zone-${next.zones[1].id}`)).toBeDisabled();
    await expect(page.getByTestId(`gate-zone-${next.zones[2].id}`)).toBeDisabled();
    const before = await stored(page);
    await page.getByTestId(`gate-zone-${next.zones[0].id}`).click();
    await expect
      .poll(async () => [await frame(page), (await where(page))[0]][1], { timeout: 90_000 })
      .not.toBe('hub');
    expect((await where(page))[1]).toBe(1);

    // Closing the game brings the character back to this outpost with everything it had.
    await page.reload();
    await ready(page);
    expect(await where(page)).toEqual(['hub', next.depth]);
    expect(await stored(page)).toEqual(before);
    expect(errors).toEqual([]);
  });
}

test('Outpost V to the finale: closed with every reason, open in free roam, back after a restart', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const v = ROUTE[4] as RouteStop;
  const enter = page.getByTestId('gate-finale');

  await arrive(page, v, { cleared: 2, level: 29 });
  await use(page, 'gate');
  await expect(enter).toBeDisabled();
  await expect(page.getByTestId('gate-last')).toContainText(/Clear SYNAPTIC CORTEX/);
  await expect(page.getByTestId('gate-last')).toContainText(/Reach level 30/);

  await arrive(page, v, { cleared: 3, level: 30, finaleBossDefeated: true });
  await use(page, 'gate');
  await expect(enter).toBeEnabled();
  await enter.click();
  await expect
    .poll(async () => [await frame(page), (await where(page))[0]][1], { timeout: 90_000 })
    .not.toBe('hub');
  await expect(page.locator('.place-name')).toHaveText('THE WET ROOM');

  await page.reload();
  await ready(page);
  expect(await where(page)).toEqual(['hub', v.depth]);
});
