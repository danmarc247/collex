import { expect, type Page, test } from '@playwright/test';

const HUB_URL = '/?test=1&seed=7&scene=hub&forceWebGL=1';

async function bootHub(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(HUB_URL);
  await page.waitForFunction(
    () => window.__game && (window.__game.ready || window.__game.error !== null),
    null,
    { timeout: 60_000 },
  );
  return errors;
}

test('Outpost-04 Compliance Terminal mounts on WebGL2 fallback, transitions to proximity, and stays within budget', async ({
  page,
}) => {
  const errors = await bootHub(page);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();

  await page.evaluate(async () => {
    window.__game?.step(10);
    await window.__game?.frame();
  });

  const initialProbe = await page.evaluate(() => window.__game?.probe());
  expect(initialProbe?.worldTerminal).toBeTruthy();
  expect(initialProbe?.worldTerminal?.drawCallsBudget ?? 99).toBeLessThanOrEqual(5);
  expect(initialProbe?.worldTerminal?.state).toBe('idle');

  // Walk K-04 toward the Compliance Terminal into proximity range
  const afterWalk = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('no hooks');
    const term = g.probe().worldTerminal;
    if (!term) throw new Error('no worldTerminal');
    for (let i = 0; i < 120; i++) {
      const cur = g.probe().worldTerminal;
      if (!cur || cur.dist <= 2.2) break;
      g.setActions({ moveTo: { x: term.x, z: term.z + 1.2 } });
      g.step(4);
    }
    g.setActions({ moveTo: null });
    await g.frame();
    return {
      probe: g.probe().worldTerminal,
      snap: g.snapshot(),
    };
  });

  expect(afterWalk.probe?.state).toBe('proximity');
  expect(afterWalk.snap.backend).toBe('webgl2');
  expect(afterWalk.snap.drawCalls).toBeLessThanOrEqual(300);
  expect(afterWalk.snap.triangles).toBeLessThanOrEqual(500_000);

  // Activate terminal via interact action (triggers camera zoom/tilt framing & input capture)
  await page.evaluate(async () => {
    window.__game?.setActions({ interact: true });
    await window.__game?.frame();
    window.__game?.setActions({ interact: false });
    await window.__game?.frame();
  });
  const activeProbe = await page.evaluate(() => window.__game?.probe().worldTerminal);
  expect(activeProbe?.state).toBe('active');
  expect(activeProbe?.captured).toBe(true);
  expect(activeProbe?.menu).toBe('root');

  // Navigate keyboard-only to Equipment Register and disconnect with Escape
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.evaluate(async () => {
    await window.__game?.frame();
  });
  const eqProbe = await page.evaluate(() => window.__game?.probe().worldTerminal);
  expect(eqProbe?.menu).toBe('equipment_register');

  await page.keyboard.press('Escape');
  await page.evaluate(async () => {
    await window.__game?.frame();
  });
  const disconnectedProbe = await page.evaluate(() => window.__game?.probe().worldTerminal);
  expect(disconnectedProbe?.captured).toBe(false);
  expect(disconnectedProbe?.state).toBe('proximity');
  expect(errors).toEqual([]);
});
