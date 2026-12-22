import { expect, test } from '@playwright/test';
import { prologueDropPoint, prologuePlaces, prologueRoute } from '../../src/sim/level/prologueCorridor';
import { deployFirstZone } from './deployFirstZone';

type Point = { x: number; z: number };

/** Plays the whole tutorial in the browser: round both corners, the fight, the vest, the gate. */
test('Zone 0 tutorial from the start to Outpost-04, with pictures of the way', async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?test=1&forceWebGL=1&seed=7&zone=zone0_prologue');
  await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90_000 });

  const state = () =>
    page.evaluate(() => {
      const s = window.__game?.snapshot();
      const { enemy, exitOpen } = window.__game?.probe() ?? {};
      return { scene: s?.scene, player: s?.player, enemy, exitOpen };
    });
  const walkTo = async (p: Point) => {
    await page.evaluate(({ x, z }) => {
      const g = window.__game;
      g?.setActions({ moveTo: { x, z } });
      for (let i = 0; i < 900; i++) {
        g?.step(1);
        const at = g?.snapshot().player;
        if (at && Math.hypot(at.x - x, at.z - z) < 0.7) break;
      }
      g?.setActions({ moveTo: null });
    }, p);
    const { player } = await state();
    expect(Math.hypot((player?.x ?? 0) - p.x, (player?.z ?? 0) - p.z)).toBeLessThan(1);
  };
  const picture = async (name: string) => {
    await page.evaluate(async () => {
      for (let i = 0; i < 6; i++) await window.__game?.frame();
    });
    await page.screenshot({ path: testInfo.outputPath(`tutorial-${name}.png`) });
  };

  const { dash } = prologuePlaces();
  const [, , corner, bay] = prologueRoute() as [Point, Point, Point, Point];
  await picture('1-start');
  await walkTo(dash);
  await page.evaluate(() => {
    window.__game?.setActions({ dodge: true, moveX: 1 });
    window.__game?.step(1);
    window.__game?.setActions({ dodge: false, moveX: 0 });
    window.__game?.step(60);
  });
  await picture('2-seam');
  await walkTo(corner);
  expect((await state()).enemy?.awake).toBe(false);
  await picture('3-first-corner');
  await walkTo(bay);
  expect((await state()).enemy?.awake).toBe(false);
  await picture('4-south-corridor');

  await page.evaluate(() => {
    const g = window.__game;
    for (let i = 0; i < 3600; i++) {
      const enemy = g?.probe().enemy;
      if (!enemy) break;
      const near = enemy.dist < 1.9;
      g?.setActions({ moveTo: near ? null : enemy, attack: near, aimX: enemy.x, aimZ: enemy.z });
      g?.step(1);
    }
    g?.setActions({ moveTo: null, attack: false });
    g?.step(30);
  });
  expect((await state()).enemy).toBeNull();
  const drop = prologueDropPoint();
  await walkTo({ x: drop.x - 1.4, z: drop.z });
  await picture('5-drop');

  const { x, z } = (await state()).player as Point;
  expect(Math.hypot(x - drop.x, z - drop.z)).toBeLessThan(2.2);
  await walkTo(drop);
  await page.evaluate(() => {
    window.__game?.setActions({ interact: true });
    window.__game?.step(1);
    window.__game?.setActions({ interact: false });
    window.__game?.step(30);
  });
  await page.evaluate(async () => {
    await window.__game?.frame();
  });
  await page.getByTestId('action-dock').locator('button', { hasText: 'GEAR' }).click();
  // A single click only inspects; equipping is a deliberate double-click (owner, 22 Dec).
  await page.getByTestId('inventory-panel').locator('.bag-item').first().dblclick();
  await page.keyboard.press('Escape');
  await page.evaluate(async () => {
    await window.__game?.frame();
    window.__game?.step(2);
  });
  expect((await state()).exitOpen, 'the exit opens once the vest is worn').toBe(true);
  await walkTo(prologuePlaces().exit);
  await picture('6-exit');
  const route = prologueRoute();
  await walkTo(route[route.length - 1] as Point);
  await page.evaluate(() => {
    window.__game?.setActions({ interact: true });
    window.__game?.step(1);
    window.__game?.setActions({ interact: false });
  });
  await expect.poll(async () => (await state()).scene, { timeout: 60_000 }).toBe('hub');
  await deployFirstZone(page);
  expect(errors).toEqual([]);
});
