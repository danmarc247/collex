import { expect, type Page, test } from '@playwright/test';

/** Act IV: Hangar-00 and the Collapse, on the low tier (GAME.md, Quality bar: low tier budget). */
const URL = '/?test=1&seed=7&scene=hangar&forceWebGL=1&quality=low';
const LOW_BUDGET = { drawCalls: 150, triangles: 200_000 };
/** Sim steps from entering to the collapse event for a player who never attacks (STAGE in sim/tuning). */
const TRIGGER = 90 + 480;

async function boot(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(URL);
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    {
      timeout: 60_000,
    },
  );
  return errors;
}

/** Steps the simulation to `seconds` into the Collapse and presents one frame. */
async function seek(page: Page, seconds: number) {
  return page.evaluate(async (s) => {
    const g = window.__game;
    if (!g) throw new Error('no hooks');
    const c = g.probe().collapse;
    const now = c ? Math.round(c.t * 60) : 0;
    const want = Math.round(s * 60);
    if (want - 1 > now) g.step(want - now - 1);
    await g.frame();
    return { collapse: g.probe().collapse, flow: g.snapshot().flow };
  }, seconds);
}

test('Hangar-00 boots on the low tier within budget', async ({ page }) => {
  const errors = await boot(page);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();
  await page.evaluate(async () => {
    window.__game?.step(30);
    await window.__game?.frame();
  });
  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(snap).toMatchObject({
    seed: 7,
    tick: 31,
    scene: 'hangar',
    backend: 'webgl2',
    flow: 'playing',
    enemies: 12,
  });
  expect(snap?.drawCalls ?? 0).toBeGreaterThan(0);
  expect(snap?.drawCalls ?? 0).toBeLessThanOrEqual(LOW_BUDGET.drawCalls);
  expect(snap?.triangles ?? 0).toBeLessThanOrEqual(LOW_BUDGET.triangles);
  expect(errors).toEqual([]);
});

test('Eight quiet seconds in the hangar run the Collapse to the black hold and the empty title', async ({
  page,
}) => {
  const errors = await boot(page);
  await page.evaluate(async (n) => {
    const g = window.__game;
    if (!g) throw new Error('no hooks');
    g.step(n - 1);
    await g.frame();
  }, TRIGGER);
  expect(await page.evaluate(() => window.__game?.probe().collapse)).toMatchObject({ phase: 'pullback' });
  await expect(page.getByTestId('collapse-cursor')).toBeVisible();
  await expect(page.getByTestId('collapse-cursor')).toHaveText('>');
  await expect(page.getByTestId('hud-prompt')).toBeHidden();

  // Paint lifting off the floor with its motes, then the corridor: both within the low budget.
  expect((await seek(page, 8)).collapse?.phase).toBe('pullback');
  const lifting = await page.evaluate(() => window.__game?.snapshot());
  expect(lifting?.drawCalls ?? 0).toBeLessThanOrEqual(LOW_BUDGET.drawCalls);
  expect(lifting?.triangles ?? 0).toBeLessThanOrEqual(LOW_BUDGET.triangles);
  expect((await seek(page, 30)).collapse?.phase).toBe('corridor');
  const snap = await page.evaluate(() => window.__game?.snapshot());
  expect(snap?.drawCalls ?? 0).toBeLessThanOrEqual(LOW_BUDGET.drawCalls);
  expect(snap?.triangles ?? 0).toBeLessThanOrEqual(LOW_BUDGET.triangles);

  // The snap and the black hold: no cursor, no HUD, still playing underneath.
  const hold = await seek(page, 52);
  expect(hold).toMatchObject({ collapse: { phase: 'black' }, flow: 'playing' });
  await expect(page.getByTestId('collapse-cursor')).toBeHidden();
  await expect(page.getByTestId('new-take-screen')).toBeHidden();

  // After eleven seconds of black: the title with one prompt and no continue.
  const end = await seek(page, 60);
  expect(end).toMatchObject({ collapse: { phase: 'done' }, flow: 'title' });
  await expect(page.getByTestId('new-take-screen')).toBeVisible();
  await expect(page.getByTestId('new-take')).toHaveText('[START NEW TAKE]');
  await expect(page.getByTestId('title-screen')).toBeHidden();
  await expect(page.getByTestId('new-take-screen').getByRole('button')).toHaveCount(1);
  expect(errors).toEqual([]);
});
