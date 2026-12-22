/**
 * What the end-to-end tests of the campaign share: a stored character at any point of the route, the way
 * to a station with everything its operator says, and the stored save.
 */
import { expect, type Page } from '@playwright/test';
import { type RouteStop, type SaveOptions, saveAt } from '../unit/fixtures/campaignRoute';

const URL = '/?test=1&seed=7&forceWebGL=1&save=1';

/** Stores a character before the game loads, so that the first boot already finds it. */
async function seed(page: Page, entries: Record<string, unknown>): Promise<void> {
  await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<p>seed</p>' }));
  await page.goto('/seed.html');
  await page.evaluate(
    (values) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('keyval-store');
        open.onupgradeneeded = () => open.result.createObjectStore('keyval');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('keyval', 'readwrite');
          for (const [key, value] of Object.entries(values)) tx.objectStore('keyval').put(value, key);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    entries,
  );
}

export async function ready(page: Page): Promise<void> {
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    { timeout: 90_000 },
  );
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();
}

export const frame = (page: Page) => page.evaluate(() => window.__game?.frame());

export const where = (page: Page) =>
  page.evaluate(() => {
    const s = window.__game?.snapshot();
    return [s?.scene, s?.depth];
  });

/** Walks to a station and interacts. */
export async function walkTo(page: Page, kind: string): Promise<void> {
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
}

/** Turns the pages of the open talk until it asks something. */
export async function toQuestion(page: Page): Promise<void> {
  const question = page.getByTestId('story-choice-0');
  const next = page.getByTestId('story-continue');
  for (let i = 0; i < 20 && !(await question.isVisible()) && (await next.isVisible()); i++) {
    await next.click();
    await frame(page);
  }
  await expect(question).toBeVisible();
}

/** Uses a station: answers whatever its operator says, and closes the finished talk. */
export async function use(page: Page, kind: string): Promise<void> {
  await walkTo(page, kind);
  const choice = page.getByTestId(/^story-(continue|choice-0)$/);
  for (let i = 0; i < 80 && (await choice.isVisible()); i++) {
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

export async function closePanel(page: Page): Promise<void> {
  const panel = page.getByTestId('station-panel');
  if (!(await panel.isVisible())) return;
  await panel.getByRole('button', { name: /close/i }).first().click();
  await frame(page);
}

/** Boots a character that stands in the outpost of `stop`, with this stored story if one is given. */
export async function arrive(page: Page, stop: RouteStop, o: SaveOptions, story?: string): Promise<void> {
  await seed(page, {
    'collex.save.v1': saveAt(stop.depth, o),
    ...(story ? { 'collex.story.v1': story } : {}),
  });
  await page.goto(URL);
  await ready(page);
  expect(await where(page)).toEqual(['hub', stop.depth]);
}

/** Everything a restart must not change, read from the stored save. */
export const stored = (page: Page) =>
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

type SectorSave = { zones: Record<string, { status: string }>; floorCheckpoints: Record<string, number> };

/** The stored save once its character has entered this Zone: started, on the first floor, all else as it was. */
export function withStarted(save: Record<string, unknown>, zoneId: string): Record<string, unknown> {
  const next = structuredClone(save);
  for (const sector of [next.sector2Progress, next.sector3Progress] as (SectorSave | undefined)[]) {
    const zone = sector?.zones[zoneId];
    if (!sector || !zone) continue;
    zone.status = 'in_progress';
    sector.floorCheckpoints[zoneId] = 1;
  }
  return next;
}
