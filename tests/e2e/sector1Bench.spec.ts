import { expect, test } from '@playwright/test';
import { checkPerfRenderer, combatOptions, FRAME_P95_MS, hardware } from './combatBenchmark';
import { bootTestMode } from './gameBoot';

test.use(combatOptions);

test('60 benchmark frames render 60 combat steps against 30 enemies', async ({ page }) => {
  const errors = await bootTestMode(page, '/?test=1&seed=7&scene=tenement&forceWebGL=1');
  await checkPerfRenderer(page);
  const { baseline, before, after, bench, error, faults } = await page.evaluate(async () => {
    const game = window.__game;
    if (!game) throw new Error('Missing test hooks');
    await game.frame();
    const baseline = game.snapshot();
    const kinds = ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const;
    game.setActions({
      commands: [
        { type: 'god_mode', on: true },
        { type: 'clear_enemies' },
        ...kinds.map((kind) => ({ type: 'spawn_enemy' as const, kind, count: 6, radius: 2 })),
      ],
    });
    await game.frame();
    const before = game.snapshot();
    game.setActions({ attack: true });
    const bench = await game.bench(60);
    return { baseline, before, after: game.snapshot(), bench, error: game.error, faults: game.faults };
  });
  expect(errors).toEqual([]);
  expect(error).toBeNull();
  expect(faults).toBe(0);
  expect(baseline.drawCalls).toBeGreaterThan(0);
  expect(before.drawCalls).toBeGreaterThan(0);
  expect(before.drawCalls).toBeLessThanOrEqual(300);
  expect(before.enemies).toBe(30);
  expect(after.tick - before.tick).toBe(60);
  expect(bench.renderedFrames).toBe(60);
  expect(bench.simStepMs.mean).toBeGreaterThan(0);
  expect(bench.simStepMs.p95).toBeLessThanOrEqual(bench.cpuMs.p95);
  expect(bench.drawCalls).toBeGreaterThan(0);
  expect(bench.drawCalls).toBeLessThanOrEqual(300);
  expect(bench.peakDrawCalls).toBeGreaterThanOrEqual(bench.drawCalls);
  expect(bench.peakDrawCalls).toBeLessThanOrEqual(300);
  console.log('Combat p95 in ms', {
    frame: bench.frameMs.p95,
    cpu: bench.cpuMs.p95,
    sim: bench.simStepMs.p95,
    drawCalls: bench.drawCalls,
    peakDrawCalls: bench.peakDrawCalls,
  });
  if (process.env.COLLEX_SWIFTSHADER_PERF) {
    expect(bench.cpuMs.p95).toBeLessThanOrEqual(12);
  }
  if (hardware) {
    expect(bench.frameMs.p95).toBeLessThanOrEqual(FRAME_P95_MS);
    expect(bench.simStepMs.p95).toBeLessThan(4);
  }
});

for (const scene of ['hub', 'tenement', 'foundry', 'stacks']) {
  test(`${scene} draw and triangle budgets after 30 steps and one frame`, async ({ page }) => {
    const errors = await bootTestMode(page, `/?test=1&seed=7&scene=${scene}&forceWebGL=1`);
    const snapshot = await page.evaluate(async () => {
      const game = window.__game;
      if (!game) throw new Error('Missing test hooks');
      game.step(30);
      await game.frame();
      return game.snapshot();
    });
    expect(errors).toEqual([]);
    expect(snapshot.scene).toBe(scene);
    expect(snapshot.drawCalls).toBeGreaterThan(0);
    expect(snapshot.triangles).toBeGreaterThan(0);
    expect(snapshot.drawCalls).toBeLessThanOrEqual(300);
    expect(snapshot.triangles).toBeLessThanOrEqual(500000);
  });
}

test('open tactical map handles 60 pointer moves and frames without layout reads', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  const errors = await bootTestMode(page, '/?test=1&seed=7&scene=tenement&forceWebGL=1');
  await page.keyboard.press('m');
  const map = page.getByTestId('minimap-overlay-canvas');
  await expect(map).toBeVisible();
  const reads = await map.evaluate(async (canvas) => {
    const game = window.__game;
    if (!game) throw new Error('Missing test hooks');
    await game.frame();
    await game.frame();
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        button: 0,
        bubbles: true,
        clientX: rect.left + rect.width / 4,
        clientY: rect.top + rect.height / 2,
      }),
    );
    const original = Element.prototype.getBoundingClientRect;
    const calls: string[] = [];
    Element.prototype.getBoundingClientRect = function () {
      calls.push(`${this.tagName} ${this.className}`);
      return original.call(this);
    };
    try {
      for (let i = 0; i < 60; i++) {
        canvas.dispatchEvent(
          new PointerEvent('pointermove', {
            bubbles: true,
            clientX: rect.left + rect.width * (0.25 + i / 120),
            clientY: rect.top + rect.height / 2,
          }),
        );
        await game.frame();
      }
    } finally {
      Element.prototype.getBoundingClientRect = original;
      canvas.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          clientX: rect.left + rect.width * 0.75,
          clientY: rect.top + rect.height / 2,
        }),
      );
    }
    return calls;
  });
  expect(errors).toEqual([]);
  expect(reads).toEqual([]);
});
