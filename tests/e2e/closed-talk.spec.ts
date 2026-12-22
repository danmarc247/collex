/** A talk closed before its last answer waits at its station (Collex-j977). */
import { expect, type Page, test } from '@playwright/test';
import { ROUTE, type RouteStop } from '../unit/fixtures/campaignRoute';
import { arrive, frame, use, walkTo } from './campaign';

const WAYS: readonly [string, (page: Page) => Promise<unknown>][] = [
  ['Escape', (page) => page.keyboard.press('Escape')],
  ['the close button', (page) => page.getByTestId('story-close').click()],
  ['a click beside it, then walking away', (page) => page.mouse.click(8, 300)],
];

for (const [name, close] of WAYS) {
  test(`Outpost II: the signing talk closed by ${name} comes back and opens the gate panel`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await arrive(page, ROUTE[1] as RouteStop, { cleared: 3 });
    const dialog = page.getByTestId('story-dialog');
    const question = page.getByTestId('story-choice-0');
    await walkTo(page, 'gate');
    await expect(question).toBeVisible();
    await close(page);
    await frame(page);
    await expect(dialog).toBeHidden();

    // Off to another station and back.
    await page.evaluate(() => {
      const g = window.__game;
      const other = g?.probe().stations.find((s) => s.kind === 'merchant');
      g?.setActions({ moveTo: other ? { x: other.x, z: other.z } : null });
      g?.step(240);
      g?.setActions({ moveTo: null });
    });
    await frame(page);
    await expect(dialog).toBeHidden();
    await walkTo(page, 'gate');
    await expect(question).toBeVisible();

    await use(page, 'gate');
    await expect(page.getByTestId('station-panel')).toBeVisible();
  });
}
