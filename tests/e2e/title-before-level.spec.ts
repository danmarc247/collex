import { expect, type Page, test } from '@playwright/test';
import { TITLE_DOWNLOAD_BUDGET_BYTES, ZONE_DOWNLOAD_BUDGET_BYTES } from '../shared/downloadBudget';
import { readDownloads, summarizeDownloads } from '../shared/downloads';
import { firstLaunch } from './gameBoot';
import { playFor } from './gameTime';
import { idb, oldSave } from './savedCharacter';

/* Owner, 22 Dec 2026: "improve performance by deferred loading but without pop ins". Real game, no test mode. */

/** Level textures requested so far, and whether each was a background download. */
async function levelFiles(page: Page): Promise<{ path: string; kind: string; start: number }[]> {
  return page.evaluate(() =>
    (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter((e) => /assets\/(textures|props|characters|landmarks|bosses)\//.test(e.name))
      .map((e) => ({ path: new URL(e.name).pathname, kind: e.initiatorType, start: e.startTime })),
  );
}

test('everything of the first place is loaded before the title, and the start fetches no picture', async ({
  page,
}) => {
  test.setTimeout(240_000);
  // Idle decoding can finish between first presentation and Playwright's next poll.
  // Capture the boundary in the page and check request start times even for late responses.
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(4096);
    const observer = new MutationObserver(() => {
      // The roster is built behind the loading circle; the title shows when the circle opens.
      if (!document.body?.classList.contains('intro-reveal')) return;
      performance.mark('roster-visible');
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true, attributes: true });
  });
  const measure = async (phase: string) => {
    const rows = await page.evaluate(readDownloads);
    const report = summarizeDownloads(rows);
    expect(rows.some((row) => row.initiatorType === 'navigation')).toBe(true);
    expect(report.transferBytes).toBeGreaterThan(0);
    expect(report.requests, 'Resource Timing buffer capacity').toBeLessThan(4096);
    console.log('Cold start download', phase, JSON.stringify(report));
    await test
      .info()
      .attach(phase, { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
    return report.transferBytes;
  };
  await firstLaunch(page);
  const start = page.getByTestId('roster-create-0');
  await expect(start).toBeVisible({ timeout: 90_000 });
  await page.getByTestId('intro-loader').waitFor({ state: 'detached', timeout: 90_000 });

  const title = await measure('title');
  expect(title, 'GAME.md: boot and title').toBeLessThan(TITLE_DOWNLOAD_BUDGET_BYTES);
  const beforeTitle = await page.evaluate(() => performance.getEntriesByName('roster-visible')[0]?.startTime);
  expect(beforeTitle).toBeGreaterThan(0);
  // A file that is asked for again comes from the store of the browser; only new paths count.
  const images = async () => {
    const files = (await levelFiles(page)).filter((f) => /\.(webp|png|jpg|ktx2)$/.test(f.path));
    return [...new Map(files.map((f) => [f.path, f])).values()];
  };
  const ready = (await images()).filter((image) => image.start < (beforeTitle ?? 0));
  expect(ready.length, 'the first place is unpacked before the title').toBeGreaterThan(0);

  await start.click();
  await page.getByTestId('roster-create-confirm').click();
  const cover = page.getByTestId('zone-preload-overlay');
  await expect(cover).toBeVisible({ timeout: 60_000 });
  await expect(cover).toBeHidden({ timeout: 120_000 });
  const playable = await measure('first-playable');
  expect(playable - title, 'GAME.md: one outpost').toBeLessThan(ZONE_DOWNLOAD_BUDGET_BYTES);
  const atStart = await images();

  // Nothing of this level arrives after it is shown: advance 1.5 s of rendered game frames
  // (at least 30 frames under software rendering) to catch any late level texture loads.
  await playFor(page, 1.5);
  await measure('settled');
  expect(await images()).toHaveLength(atStart.length);
  expect(atStart.map((i) => i.path).filter((path) => !ready.some((i) => i.path === path))).toEqual([]);
});

test('a saved character arrives in the outpost with the arrival effect, after the loading screen', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await firstLaunch(page);
  await page.getByTestId('title-roster').waitFor({ timeout: 90_000 });
  await idb(page, 'collex.save.v1', oldSave());
  await page.reload();
  const start = page.getByTestId('roster-select-0');
  await expect(start).toBeVisible({ timeout: 90_000 });
  await start.click();

  // The effect is lazy-mounted. A locator read would wait for its future
  // appearance, long after the loading card has finished.
  const loading = page.locator('[data-testid="zone-preload-overlay"][data-state="visible"]');
  const arrival = await loading.evaluate(
    (card) =>
      new Promise<{ visible: boolean; initial: string | null; atArrival: string | null }>((resolve) => {
        const variant = () =>
          document
            .querySelector('[data-testid="orbital-transition-overlay"]')
            ?.getAttribute('data-glitch-variant') ?? null;
        const visible = card.checkVisibility({ visibilityProperty: true });
        const initial = variant();
        const observer = new MutationObserver(check);
        function check() {
          if (!variant()) return;
          observer.disconnect();
          resolve({ visible, initial, atArrival: card.getAttribute('data-state') });
        }
        observer.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['data-glitch-variant'],
        });
        check();
      }),
    undefined,
    { timeout: 60_000 },
  );
  expect(arrival.visible).toBe(true);
  expect(arrival.initial).toBeNull();
  expect(['opening', 'hidden']).toContain(arrival.atArrival);
});
