import { expect, test } from '@playwright/test';
import { bootTestMode } from './gameBoot';
import { idb } from './savedCharacter';

test('debug Collapse captures input and reaches the prompt by fixed steps without saving or reloading', async ({
  page,
}) => {
  const errors = await bootTestMode(page, '/?test=1&collapse=1&forceWebGL=1');
  const hud = page.getByTestId('hud-root');
  const overlay = page.getByTestId('collapse-overlay');
  const prompt = page.getByTestId('collapse-new-take');
  await expect(hud).toHaveAttribute('data-collapse', 'on');
  await expect(overlay).toHaveAttribute('data-phase', 'running');
  await expect(overlay).toBeHidden();
  const before = await page.evaluate(() => window.__game?.snapshot());
  expect(before?.player).toBeTruthy();
  await page.mouse.click(400, 220);
  await page.keyboard.press('Escape');
  await page.keyboard.press('i');
  await page.evaluate(async () => {
    const game = window.__game;
    if (!game) throw new Error('missing hooks');
    game.setActions({ attack: true, moveX: 1 });
    await game.frame();
  });
  const after = await page.evaluate(() => window.__game?.snapshot());
  expect(after?.flow).toBe('playing');
  expect(after?.player).toMatchObject({ x: before?.player?.x, z: before?.player?.z });
  expect(after?.player?.state).not.toBe('attack');
  await expect(hud).toHaveAttribute('data-overlay', 'none');
  await expect(overlay).toHaveAttribute('data-phase', 'running');
  const advance = async (n: number) =>
    page.evaluate(async (steps) => {
      const game = window.__game;
      if (!game) throw new Error('missing hooks');
      game.setActions({ attack: false, moveX: 0 });
      game.step(steps - 1);
      await game.frame();
    }, n);
  // The initial presentation and the input probe consumed two frames.
  await advance(2912 - 2);
  await expect(overlay).toBeHidden();
  await advance(1);
  await expect(overlay).toBeVisible();
  await expect(prompt).toBeHidden();
  await advance(3000 - 2913);
  await expect(overlay).toBeVisible();
  await expect(prompt).toBeHidden();
  await advance(3572 - 3000);
  await expect(prompt).toBeHidden();
  await advance(1);
  await expect(prompt).toBeVisible();
  await expect(prompt).toHaveText('[START NEW TAKE]');
  await advance(3600 - 3573);
  const navs: string[] = [];
  page.on('framenavigated', (frame) => navs.push(frame.url()));
  await prompt.click();
  await advance(1);
  await expect(prompt).toBeVisible();
  expect(navs).toEqual([]);
  expect(await page.evaluate(() => window.__game?.error)).toBeNull();
  expect(await idb(page, 'collex.save.v1')).toBeUndefined();
  expect(await page.evaluate(() => localStorage.getItem('endings'))).toBeNull();
  expect(errors).toEqual([]);
});
