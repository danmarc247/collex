import { expect, type Page, test } from '@playwright/test';

const OUTPOST_II_URL = '/?test=1&seed=7&scene=hub&depth=1&forceWebGL=1';
const FOUNDRY_URL = '/?test=1&seed=7&scene=foundry&forceWebGL=1';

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

test('Outpost II Hub boots with zero page errors and steps cleanly', async ({ page }) => {
  const errors = await bootTestMode(page, OUTPOST_II_URL);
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
    depth: 1,
    backend: 'webgl2',
    flow: 'playing',
  });
  expect(snap?.player).not.toBeNull();
  expect(errors).toEqual([]);
});

test('Sector 2 Foundry Zone boots with zero page errors, steps combat ticks cleanly, and is deterministic', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  const errorsA = await bootTestMode(page, FOUNDRY_URL);
  const errorsB = await bootTestMode(other, FOUNDRY_URL);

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
  expect(errorsA).toEqual([]);
  expect(errorsB).toEqual([]);
});

test('Outpost II Hub displays Foundry place banner under forceWebGL=1', async ({ page }) => {
  const hubErrors = await bootTestMode(page, OUTPOST_II_URL);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();
  const placeText = await page.locator('.place-name').textContent();
  expect(placeText).toContain('OUTPOST II');
  expect(hubErrors).toEqual([]);
});

for (const tileset of ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'] as const) {
  test(`Foundry zone ${tileset} boots cleanly and steps under forceWebGL=1`, async ({ page }) => {
    const errors = await bootTestMode(page, `/?test=1&seed=13&scene=foundry&tileset=${tileset}&forceWebGL=1`);
    expect(await page.evaluate(() => window.__game?.error)).toBeNull();
    await page.evaluate(async () => {
      const g = window.__game;
      if (!g) throw new Error('missing __game hooks');
      g.setActions({ moveX: 0.6, moveZ: 0.2, attack: true });
      g.step(30);
      await g.frame();
    });
    const snap = await page.evaluate(() => window.__game?.snapshot());
    expect(snap).toMatchObject({
      seed: 13,
      tick: 31,
      scene: 'foundry',
      backend: 'webgl2',
      flow: 'playing',
    });
    expect(errors).toEqual([]);
  });
}
