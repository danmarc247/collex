import { expect, type Page, test } from '@playwright/test';

const BOOT_URL = '/?test=1&seed=7&forceWebGL=1';
const SECTOR1_URL = '/?test=1&seed=7&scene=tenement&forceWebGL=1';

/** GAME.md, Quality bar: budgets for one frame. */
const BUDGET = { drawCalls: 300, triangles: 500_000 };

const BANNED_FILM_TERMS = /\b(greenroom|director|soundstage|clapperboard)\b/i;
const WALL_CLOCK_KEY = /time|timestamp|date|now|elapsed|duration|wallclock/i;
const EPOCH_MS_FLOOR = 1_000_000_000_000;

async function boot(page: Page, url = BOOT_URL): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(url);
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    { timeout: 60_000 },
  );
  return errors;
}

function collectWallClockViolations(value: unknown, path = 'snapshot'): string[] {
  if (value === null || typeof value !== 'object') return [];
  const violations: string[] = [];
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const nextPath = `${path}.${key}`;
    if (WALL_CLOCK_KEY.test(key)) {
      violations.push(`wall-clock key ${nextPath}`);
    }
    if (typeof entry === 'number' && entry >= EPOCH_MS_FLOOR) {
      violations.push(`epoch-like value at ${nextPath}=${entry}`);
    }
    if (entry !== null && typeof entry === 'object') {
      violations.push(...collectWallClockViolations(entry, nextPath));
    }
  }
  return violations;
}

async function visibleHudText(page: Page): Promise<string> {
  return page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[data-testid="hud-root"]');
    if (!root) return '';
    const parts: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || el.tagName === 'STYLE' || el.tagName === 'SCRIPT' || el.closest('[hidden]')) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      parts.push(text);
    }
    return parts.join(' ');
  });
}

test('boots /?test=1&seed=7&forceWebGL=1 cleanly with 0 console and 0 page errors', async ({ page }) => {
  const errors = await boot(page, BOOT_URL);
  const ready = await page.evaluate(() => window.__game?.ready);
  const error = await page.evaluate(() => window.__game?.error);
  expect(ready).toBe(true);
  expect(error).toBeNull();

  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(snap).toMatchObject({ seed: 7, scene: 'hub', backend: 'webgl2', flow: 'playing' });
  expect(snap?.player).not.toBeNull();
  expect(errors).toEqual([]);
});

test('snapshot has no wall-clock timestamps and step(10) + frame() execute deterministically', async ({
  page,
  context,
}) => {
  const errorsA = await boot(page, BOOT_URL);
  const other = await context.newPage();
  const errorsB = await boot(other, BOOT_URL);

  const snaps = [];
  for (const p of [page, other]) {
    expect(await p.evaluate(() => window.__game?.ready)).toBe(true);
    expect(await p.evaluate(() => window.__game?.error)).toBeNull();
    await p.evaluate(async () => {
      const g = window.__game;
      if (!g) throw new Error('no hooks');
      g.setActions({ moveX: 0.75, moveZ: -0.5 });
      g.step(10);
      await g.frame();
    });
    snaps.push(await p.evaluate(() => window.__game?.snapshot()));
  }

  expect(snaps[0]).toBeDefined();
  expect(snaps[0]?.tick).toBe(11);
  expect(collectWallClockViolations(snaps[0])).toEqual([]);

  const stripRenderCounters = (s: unknown) => ({ ...(s as object), drawCalls: 0, triangles: 0 });
  expect(stripRenderCounters(snaps[0])).toEqual(stripRenderCounters(snaps[1]));
  expect(errorsA).toEqual([]);
  expect(errorsB).toEqual([]);
});

test('opens and closes overlays (I inventory, Escape dismissal) with clean state transitions', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const errors = await boot(page, BOOT_URL);

  const inventory = page.getByTestId('inventory-panel');
  const localMap = page.getByTestId('minimap-overlay');
  const worldMap = page.getByTestId('world-map');
  const pause = page.getByTestId('pause-screen');
  const settings = page.getByTestId('settings-panel');

  await expect(page.getByTestId('hud-root')).toBeVisible();
  await expect(inventory).toBeHidden();
  await expect(localMap).toBeHidden();
  await expect(worldMap).toBeHidden();
  await expect(pause).toBeHidden();
  await expect(settings).toBeHidden();

  // Open Inventory via the [I] GEAR dock button and dismiss with Escape.
  const gearSlot = page.getByTestId('action-dock').locator('button', { hasText: 'GEAR' });
  await gearSlot.click();
  await expect(inventory).toBeVisible();
  expect(await page.evaluate(() => window.__game?.snapshot().flow)).toBe('playing');

  await page.keyboard.press('Escape');
  await expect(inventory).toBeHidden();
  expect(await page.evaluate(() => window.__game?.snapshot().flow)).toBe('playing');

  // Open and dismiss Local Map [M] and World Atlas [N] via Escape.
  await page.keyboard.press('m');
  await expect(localMap).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(localMap).toBeHidden();

  await page.keyboard.press('n');
  await expect(worldMap).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(worldMap).toBeHidden();

  // Escape with no modal open transitions playing -> paused, then Settings -> Escape -> resume.
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__game?.frame());
  expect(await page.evaluate(() => window.__game?.snapshot().flow)).toBe('paused');
  await expect(pause).toBeVisible();

  await page.getByTestId('pause-settings').click();
  await expect(settings).toBeVisible();
  await expect(pause).toBeHidden();

  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();
  await expect(pause).toBeVisible();

  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__game?.frame());
  expect(await page.evaluate(() => window.__game?.snapshot().flow)).toBe('playing');
  await expect(pause).toBeHidden();
  expect(errors).toEqual([]);
});

test('window.__game.bench(30) reports finite frame-time metrics and valid renderer stats', async ({
  page,
}) => {
  const errors = await boot(page, BOOT_URL);
  const bench = await page.evaluate(() => window.__game?.bench(30));

  expect(bench).toBeDefined();
  if (!bench) throw new Error('missing bench result');

  for (const stat of [
    bench.cpuMs.mean,
    bench.cpuMs.p95,
    bench.cpuMs.worst,
    bench.frameMs.mean,
    bench.frameMs.p95,
    bench.frameMs.worst,
  ]) {
    expect(Number.isFinite(stat)).toBe(true);
    expect(stat).toBeGreaterThanOrEqual(0);
  }
  expect(bench.cpuMs.worst).toBeGreaterThanOrEqual(bench.cpuMs.p95);
  expect(bench.frameMs.worst).toBeGreaterThanOrEqual(bench.frameMs.p95);

  expect(Number.isFinite(bench.drawCalls)).toBe(true);
  expect(bench.drawCalls).toBeGreaterThan(0);
  expect(bench.drawCalls).toBeLessThanOrEqual(BUDGET.drawCalls);

  expect(Number.isFinite(bench.triangles)).toBe(true);
  expect(bench.triangles).toBeGreaterThan(0);
  expect(bench.triangles).toBeLessThanOrEqual(BUDGET.triangles);

  expect(bench.counts).toBeDefined();
  if (bench.counts) {
    expect(bench.counts.objects).toBeGreaterThan(0);
    expect(bench.counts.geometries).toBeGreaterThan(0);
    expect(bench.counts.width).toBeGreaterThan(0);
    expect(bench.counts.height).toBeGreaterThan(0);
    expect(bench.counts.pixelRatio).toBeGreaterThan(0);
    expect(Number.isFinite(bench.counts.textures)).toBe(true);
  }

  expect(errors).toEqual([]);
});

test('visible Act I HUD text contains zero banned film-set terms', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const errors = await boot(page, BOOT_URL);
  const samples: string[] = [];

  // Outpost-04 playing HUD
  samples.push(await visibleHudText(page));

  // Unified Character & Gear sheet ([I]/[C])
  await page.getByTestId('action-dock').locator('button', { hasText: 'GEAR' }).click();
  await expect(page.getByTestId('inventory-panel')).toBeVisible();
  await expect(page.getByTestId('unified-character-sheet')).toBeVisible();
  samples.push(await visibleHudText(page));
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('inventory-panel')).toBeHidden();

  // Local map & World atlas
  await page.keyboard.press('m');
  await expect(page.getByTestId('minimap-overlay')).toBeVisible();
  samples.push(await visibleHudText(page));
  await page.keyboard.press('Escape');

  await page.keyboard.press('n');
  await expect(page.getByTestId('world-map')).toBeVisible();
  samples.push(await visibleHudText(page));
  await page.keyboard.press('Escape');

  // Pause & Settings overlays
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__game?.frame());
  await expect(page.getByTestId('pause-screen')).toBeVisible();
  samples.push(await visibleHudText(page));
  await page.getByTestId('pause-settings').click();
  await expect(page.getByTestId('settings-panel')).toBeVisible();
  samples.push(await visibleHudText(page));

  // Act I Sector 01 (Tenement Row) playing HUD
  const sectorErrors = await boot(page, SECTOR1_URL);
  await page.evaluate(async () => {
    window.__game?.step(10);
    await window.__game?.frame();
  });
  samples.push(await visibleHudText(page));

  const combined = samples.join('\n');
  expect(combined.trim().length).toBeGreaterThan(0);
  const matches = combined.match(new RegExp(BANNED_FILM_TERMS.source, 'gi')) ?? [];
  expect(matches).toEqual([]);
  expect(errors).toEqual([]);
  expect(sectorErrors).toEqual([]);
});
