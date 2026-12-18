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
