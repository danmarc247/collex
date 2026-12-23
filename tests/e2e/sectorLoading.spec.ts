import { expect, test } from '@playwright/test';
import { LEVEL_DOWNLOAD_BUDGET_BYTES } from '../../src/engine/assets/residencyManifest';
import { readDownloads, summarizeDownloads } from '../shared/downloads';
import { bootTestMode } from './gameBoot';

// Each case gets a fresh context. Include startup in the count so warm caches cannot hide a regression.
for (const [sector, tileset] of [
  [2, 'sodium_lightbox'],
  [3, 'bloom_gallery'],
  [4, 'white_void'],
  [5, 'synaptic_cortex'],
] as const) {
  test(`Sector ${sector} loads only its own sector chunk and fits the level transfer budget`, async ({
    page,
  }, info) => {
    await page.addInitScript(() => performance.setResourceTimingBufferSize(4096));
    const errors = await bootTestMode(page, `/?test=1&forceWebGL=1&scene=foundry&seed=7&zone=${tileset}`);
    expect(errors).toEqual([]);
    const sectors = await page.evaluate(() =>
      performance.getEntriesByType('resource').flatMap(({ name }) => {
        const match = /\/sector([1-5])-[\w-]+\.js$/.exec(new URL(name).pathname);
        return match ? [Number(match[1])] : [];
      }),
    );
    expect([...new Set(sectors)]).toEqual([sector]);
    const report = summarizeDownloads(await page.evaluate(readDownloads));
    console.log(`Sector ${sector} cold transfer`, JSON.stringify(report));
    await info.attach('cold transfer', { body: JSON.stringify(report), contentType: 'application/json' });
    expect(report.requests).toBeLessThan(4096);
    expect(report.transferBytes).toBeGreaterThan(0);
    expect(report.transferBytes).toBeLessThan(LEVEL_DOWNLOAD_BUDGET_BYTES);
  });
}
