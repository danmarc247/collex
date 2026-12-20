import { expect, type Page, test } from '@playwright/test';

const TITLE_URL = '/?forceWebGL=1';
const HUB_URL = '/?test=1&seed=7&scene=hub&forceWebGL=1';
const TENEMENT_URL = '/?test=1&seed=7&scene=tenement&forceWebGL=1';
const DEV_URL = '/?dev=1&forceWebGL=1';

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

async function bootInteractiveTitle(page: Page, url: string): Promise<string[]> {
  const errors = attachErrorCollectors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url);
  await expect(page.locator('.intro-loader')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 60_000 });
  return errors;
}

test('title screen renders Campaign branding and 6-slot Character Roster with zero dead Endless menu items', async ({
  page,
}) => {
  const errors = await bootInteractiveTitle(page, TITLE_URL);

  const titleScreen = page.getByTestId('title-screen');
  await expect(page.getByTestId('title-campaign-subtitle')).toContainText('THE LEGEND TO COME');

  const roster = page.getByTestId('title-roster');
  await expect(roster).toBeVisible();
  await expect(roster.locator('[data-testid^="roster-slot-"]')).toHaveCount(6);

  await expect(page.getByTestId('title-deploy')).toBeVisible();
  await expect(page.getByTestId('title-start')).toBeVisible();
  await expect(page.getByTestId('title-settings')).toBeVisible();

  const titleText = (await titleScreen.innerText()).trim();
  expect(titleText).not.toMatch(/\bendless\b/i);
  expect(errors).toEqual([]);
});

test('Outpost-04 Hub boots with zero page errors, renders K-04 LV 01 badge, and steps cleanly', async ({
  page,
}) => {
  const errors = await bootTestMode(page, HUB_URL);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();

  await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('missing __game hooks');
    g.step(10);
    await g.frame();
  });

  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(snap).toMatchObject({ seed: 7, tick: 11, scene: 'hub', backend: 'webgl2', flow: 'playing' });
  expect(snap?.player).not.toBeNull();

  const levelBadge = page.getByTestId('hud-player-level');
  await expect(levelBadge).toBeVisible();
  await expect(levelBadge).toHaveText('LV 01');
  await expect(levelBadge).toHaveAttribute('data-level', '1');

  expect(errors).toEqual([]);
});

test('Sector 1 Zone 1 boots with zero page errors, steps combat ticks cleanly, and is deterministic', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  const errorsA = await bootTestMode(page, TENEMENT_URL);
  const errorsB = await bootTestMode(other, TENEMENT_URL);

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
    scene: 'tenement',
    backend: 'webgl2',
    flow: 'playing',
  });
  expect(snaps[0]?.player).not.toBeNull();

  const stripRenderCounters = (s: unknown) => ({ ...(s as object), drawCalls: 0, triangles: 0 });
  expect(stripRenderCounters(snaps[0])).toEqual(stripRenderCounters(snaps[1]));
  expect(errorsA).toEqual([]);
  expect(errorsB).toEqual([]);
});

test('Debug LIBRARY LAB renders Per-Library Memory & CPU Profiler', async ({ page }) => {
  const errors = await bootInteractiveTitle(page, DEV_URL);

  const debugTrigger = page.getByTestId('debug-trigger');
  await expect(debugTrigger).toBeVisible();
  await debugTrigger.click();

  const debugAtlas = page.getByTestId('debug-atlas');
  await expect(debugAtlas).toBeVisible();

  const libTab = debugAtlas.locator('button[data-tab="libraries"]');
  await expect(libTab).toHaveText('LIBRARY LAB');
  await libTab.click();

  const profiler = page.getByTestId('dbg-lib-profiler');
  await expect(profiler).toBeVisible();
  await expect(profiler).toContainText('MEMORY & CPU PROFILER (PER LIBRARY)');
  await expect(profiler.locator('table')).toBeVisible();

  expect(errors).toEqual([]);
});
