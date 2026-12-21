import { expect, type Page, test } from '@playwright/test';

const SCENES = ['reference', 'hub', 'tenement', 'foundry', 'stacks'] as const;
const url = (scene: string) => `/?test=1&seed=7&scene=${scene}&forceWebGL=1`;

/** GAME.md, Quality bar: budgets for one frame. */
const BUDGET = { drawCalls: 300, triangles: 500_000 };

async function boot(page: Page, scene: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(url(scene));
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    {
      timeout: 60_000,
    },
  );
  return errors;
}

for (const scene of SCENES) {
  test(`${scene} boots on the WebGL 2 fallback without errors and within budget`, async ({ page }) => {
    const errors = await boot(page, scene);
    expect(await page.evaluate(() => window.__game?.error)).toBeNull();
    await page.evaluate(async () => {
      window.__game?.step(30);
      await window.__game?.frame();
    });
    const snap = await page.evaluate(() => window.__game?.snapshot());
    expect(snap).toMatchObject({ seed: 7, tick: 31, scene, backend: 'webgl2', flow: 'playing' });
    expect(snap?.player).not.toBeNull();
    expect(snap?.drawCalls ?? 0).toBeLessThanOrEqual(BUDGET.drawCalls);
    expect(snap?.triangles ?? 0).toBeLessThanOrEqual(BUDGET.triangles);
    expect(errors).toEqual([]);
  });
}

test('two fresh pages with the same seed and inputs agree', async ({ page, context }) => {
  const other = await context.newPage();
  const snaps = [];
  for (const p of [page, other]) {
    await boot(p, 'tenement');
    await p.evaluate(async () => {
      window.__game?.setActions({ moveX: 1, moveZ: 0.3, attack: true });
      window.__game?.step(240);
      await window.__game?.frame();
    });
    snaps.push(await p.evaluate(() => window.__game?.snapshot()));
  }
  const strip = (s: unknown) => ({ ...(s as object), drawCalls: 0, triangles: 0 });
  expect(strip(snaps[0])).toEqual(strip(snaps[1]));
});

test('the Auditor can hunt, kill, loot and paint the floor', async ({ page }) => {
  await boot(page, 'tenement');
  const snap = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('no hooks');
    // A new character owns no stims; the hub tops them up to two, and this test starts past the hub.
    g.setActions({ commands: [{ type: 'grant_currencies', stims: 2 }] });
    g.step(1);
    for (let n = 0; n < 320 && g.snapshot().kills < 3; n++) {
      const s = g.snapshot();
      const t = g.probe().enemy;
      if (!t || s.flow !== 'playing') break;
      const far = t.dist > 2.2;
      const lowHp = (s.player?.hp ?? 100) < 60;
      g.setActions({
        moveTo: far ? { x: t.x, z: t.z } : null,
        aimX: t.x,
        aimZ: t.z,
        attack: !far,
        skill1: !far && n % 12 === 0,
        commands: lowHp ? [{ type: 'useStim' }] : [],
      });
      g.step(6);
    }
    await g.frame();
    return g.snapshot();
  });
  expect(snap.kills).toBeGreaterThanOrEqual(3);
  expect(snap.paintCells).toBeGreaterThan(0);
  expect(snap.drawCalls).toBeLessThanOrEqual(BUDGET.drawCalls);
  expect(snap.triangles).toBeLessThanOrEqual(BUDGET.triangles);
});

test('walking up to Merchant-09 and interacting opens the shop, and a stim can be bought', async ({
  page,
}) => {
  await boot(page, 'hub');
  const result = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('no hooks');
    const merchant = g.probe().stations.find((s) => s.kind === 'merchant');
    if (!merchant) throw new Error('no merchant');
    // A new character owns no money.
    g.setActions({ commands: [{ type: 'grant_currencies', scrip: 100 }] });
    g.step(1);
    for (let n = 0; n < 200; n++) {
      const m = g.probe().stations.find((s) => s.kind === 'merchant');
      if (!m || m.dist < 1.6) break;
      g.setActions({ moveTo: { x: merchant.x, z: merchant.z } });
      g.step(6);
    }
    g.setActions({ moveTo: null, interact: true });
    await g.frame();
    const before = g.snapshot().scrip;
    return { open: g.probe().openStation, before };
  });
  // First-time Outpost-04 arrival opens Pell Hargreave's transmission dialog before handing off to the shop.
  if (result.open !== 'merchant') {
    await page.keyboard.press('Escape');
    await page.evaluate(async () => {
      const g = window.__game;
      if (!g) return;
      g.setActions({ moveTo: null, interact: false });
      await g.frame();
      if (g.probe().openStation !== 'merchant') {
        g.setActions({ moveTo: null, interact: true });
        await g.frame();
      }
    });
  }
  const openStation = await page.evaluate(() => window.__game?.probe().openStation);
  expect(openStation).toBe('merchant');
  await expect(page.getByTestId('station-panel')).toBeVisible();
  await page.getByTestId('buy-stim').click();
  await page.evaluate(() => window.__game?.frame());
  const after = await page.evaluate(() => window.__game?.snapshot().scrip);
  expect(after).toBeLessThan(result.before);
});
