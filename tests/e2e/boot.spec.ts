import { expect, test } from '@playwright/test';
import { bootTestMode } from './gameBoot';
import { expectGoldenScene } from './golden';

const SCENES = ['reference', 'hub', 'tenement', 'foundry', 'stacks'] as const;
const url = (scene: string) => `/?test=1&seed=7&scene=${scene}&forceWebGL=1`;

/** GAME.md, Quality bar: budgets for one frame. */
const BUDGET = { drawCalls: 300, triangles: 500_000 };

for (const scene of SCENES) {
  // Scenario: Sector boots on the fallback
  const title = `${scene} boots on the WebGL 2 fallback without errors and within budget, and keeps its look`;
  test(title, { tag: '@visual' }, async ({ page }) => {
    const errors = await bootTestMode(page, url(scene));
    const snap = await page.evaluate(async () => {
      const game = window.__game;
      if (!game) throw new Error('missing game hooks');
      game.step(30);
      await game.frame();
      return game.snapshot();
    });
    expect(snap).toMatchObject({ seed: 7, tick: 31, scene, backend: 'webgl2', flow: 'playing' });
    expect(snap.player).toBeTruthy();
    expect(snap.drawCalls).toBeLessThanOrEqual(BUDGET.drawCalls);
    expect(snap.triangles).toBeLessThanOrEqual(BUDGET.triangles);
    await expectGoldenScene(page, scene);
    expect(errors).toEqual([]);
  });
}

test('test mode advances only on explicit steps and frames', async ({ page }) => {
  const errors = await bootTestMode(page, url('reference'));
  const ticks = await page.evaluate(async () => {
    const game = window.__game;
    if (!game) throw new Error('missing game hooks');
    const tick = () => game.snapshot().tick;
    const initial = tick();
    game.step(7);
    const stepped = tick();
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const idle = tick();
    await game.frame();
    return { initial, stepped, idle, rendered: tick() };
  });
  expect(ticks).toEqual({ initial: 0, stepped: 7, idle: 7, rendered: 8 });
  expect(errors).toEqual([]);
});

test('an unknown camera is rejected without changing the rendered view', async ({ page }) => {
  const errors = await bootTestMode(page, url('reference'));
  // Locator screenshots include the animated HTML HUD above the canvas.
  const view = () => page.locator('#game').screenshot({ style: '#hud { display: none !important; }' });
  await page.evaluate(() => window.__game?.setCamera('low'));
  const before = await view();
  await expect(page.evaluate(() => window.__game?.setCamera('missing'))).rejects.toThrow(
    'unknown camera: missing',
  );
  expect((await view()).equals(before)).toBe(true);
  expect(errors).toEqual([]);
});

test('the same inputs agree across single and batched steps', async ({ page, context }) => {
  const snapshots = [];
  for (const batch of [240, 1]) {
    const p = batch === 240 ? page : await context.newPage();
    const errors = await bootTestMode(p, url('tenement'));
    const snapshot = await p.evaluate(async (size) => {
      const game = window.__game;
      if (!game) throw new Error('missing game hooks');
      game.setActions({ moveX: 1, moveZ: 0.3, attack: true });
      for (let i = 0; i < 240; i += size) game.step(size);
      await game.frame();
      const { drawCalls, triangles, ...state } = game.snapshot();
      return state;
    }, batch);
    expect(snapshot.tick).toBe(241);
    expect(errors).toEqual([]);
    snapshots.push(snapshot);
  }
  expect(snapshots[0]).toEqual(snapshots[1]);
});

test('the Auditor can hunt, kill, loot and paint the floor', async ({ page }) => {
  await bootTestMode(page, url('tenement'));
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
  await bootTestMode(page, url('hub'));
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

test('losing the WebGL context rejects an in-flight benchmark and stops the simulation', async ({ page }) => {
  await bootTestMode(page, url('hub'));
  const result = await page.evaluate(async () => {
    const game = window.__game;
    const gl = document.querySelector<HTMLCanvasElement>('#game')?.getContext('webgl2');
    const loss = gl?.getExtension('WEBGL_lose_context');
    if (!game || !loss) throw new Error('Missing game or WebGL context loss extension');
    const run = game.bench(60).then(
      () => null,
      (reason) => String(reason),
    );
    loss.loseContext();
    const reason = await run;
    const tick = game.snapshot().tick;
    await new Promise(requestAnimationFrame);
    return { reason, error: game.error, tick, after: game.snapshot().tick };
  });
  expect(result.error).toContain('device lost');
  expect(result.reason).toBe(result.error);
  expect(result.tick).toBeLessThan(60);
  expect(result.after).toBe(result.tick);
  await expect(page.locator('#overlay')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reload', exact: true })).toBeVisible();
});
