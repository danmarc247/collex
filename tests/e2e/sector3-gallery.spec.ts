import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

const OUTPOST_III_URL = '/?test=1&seed=7&forceWebGL=1&scene=hub&tileset=hub_gallery&depth=2';
const BLOOM_GALLERY_URL = '/?test=1&seed=7&forceWebGL=1&scene=foundry&tileset=bloom_gallery';

const ARTIFACT_DIR = '/Users/daniel/.gemini/antigravity/brain/e6abfe87-1db0-44c0-9485-a1240b3d42a4';
const OUTPOST_III_SHOT = `${ARTIFACT_DIR}/live_s3_outpost03_gallery_hub.png`;
const BLOOM_GALLERY_SHOT = `${ARTIFACT_DIR}/live_s3_bloom_gallery_zone.png`;

function attachErrorCollectors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

async function bootTestMode(page: Page, url: string): Promise<string[]> {
  const errors = attachErrorCollectors(page);
  await page.goto(url);
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    { timeout: 60_000 },
  );
  return errors;
}

async function captureAndVerifyNonBlack(page: Page, outPath: string): Promise<void> {
  mkdirSync(dirname(outPath), { recursive: true });
  const pngBuffer = await page.screenshot({ path: outPath });
  expect(pngBuffer.byteLength).toBeGreaterThan(8_000);

  const b64 = pngBuffer.toString('base64');
  const nonBlackRatio = await page.evaluate(async (data) => {
    const res = await fetch(`data:image/png;base64,${data}`);
    const blob = await res.blob();
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext('2d');
    if (!ctx) return 0;
    ctx.drawImage(bmp, 0, 0);
    const { data: px } = ctx.getImageData(0, 0, c.width, c.height);
    let lit = 0;
    const total = c.width * c.height;
    for (let i = 0; i < px.length; i += 4) {
      if ((px[i] ?? 0) > 10 || (px[i + 1] ?? 0) > 10 || (px[i + 2] ?? 0) > 10) lit++;
    }
    return total > 0 ? lit / total : 0;
  }, b64);

  expect(nonBlackRatio).toBeGreaterThan(0.05);
}

test('Outpost III Hub (hub_gallery) boots with zero errors, renders non-black canvas, and captures screenshot', async ({
  page,
}) => {
  const errors = await bootTestMode(page, OUTPOST_III_URL);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();

  await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    g.step(10);
    await g.frame();
  });

  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(snap).toMatchObject({
    seed: 7,
    tick: 11,
    scene: 'hub',
    depth: 2,
    backend: 'webgl2',
    flow: 'playing',
  });
  expect(snap?.player).not.toBeNull();

  await captureAndVerifyNonBlack(page, OUTPOST_III_SHOT);
  expect(errors).toEqual([]);
});

test('Sector 3 Gallery Zone 1 (bloom_gallery) boots with zero errors, renders non-black canvas, is deterministic, and captures screenshot', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  const errorsA = await bootTestMode(page, BLOOM_GALLERY_URL);
  const errorsB = await bootTestMode(other, BLOOM_GALLERY_URL);

  const snaps = [];
  for (const p of [page, other]) {
    expect(await p.evaluate(() => window.__game?.error)).toBeNull();
    await p.evaluate(async () => {
      const g = window.__game;
      if (!g) throw new Error('missing __game hooks');
      g.setActions({ moveX: 0.75, moveZ: 0.3, attack: true });
      g.step(60);
      g.setActions({ moveX: 0, moveZ: 0, dodge: true, attack: true });
      g.step(60);
      await g.frame();
    });
    snaps.push(await p.evaluate(() => window.__game?.snapshot()));
  }

  expect(snaps[0]).toMatchObject({
    seed: 7,
    tick: 121,
    scene: 'foundry',
    backend: 'webgl2',
    flow: 'playing',
  });
  expect(snaps[0]?.player).not.toBeNull();

  const stripRenderCounters = (s: unknown) => ({ ...(s as object), drawCalls: 0, triangles: 0 });
  expect(stripRenderCounters(snaps[0])).toEqual(stripRenderCounters(snaps[1]));

  await captureAndVerifyNonBlack(page, BLOOM_GALLERY_SHOT);
  expect(errorsA).toEqual([]);
  expect(errorsB).toEqual([]);
});
