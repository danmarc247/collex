import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type TestInfo, test } from '@playwright/test';
import { bootTestMode } from './gameBoot';

const hub = '/?test=1&forceWebGL=1&seed=7&scene=hub';
async function scan(page: Page, info: TestInfo, screen: string) {
  const size = page.viewportSize();
  const label = `${screen}-${size?.width}x${size?.height}`;
  const small = await page.evaluate(() => {
    const found = new Set<string>();
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      if (![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const style = getComputedStyle(el);
      if (Number.parseFloat(style.fontSize) < 12)
        found.add(`${el.tagName}.${el.className} ${style.fontSize}`);
    }
    return [...found];
  });
  expect.soft(small, label).toEqual([]);
  const results = await new AxeBuilder({ page })
    .options({ rules: { 'focus-order-semantics': { enabled: true } } })
    .analyze();
  const findings = results.violations.map(({ id, impact, nodes }) => ({
    id,
    impact,
    targets: nodes.map((n) => n.target),
  }));
  await info.attach(label, { body: JSON.stringify(findings, null, 2), contentType: 'application/json' });
  const problems = findings.filter((f) => f.impact === 'critical' || f.impact === 'serious');
  if (problems.length) throw new Error(`${label} ${JSON.stringify(problems)}`);
}
async function pause(page: Page) {
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__game?.frame());
  await expect(page.getByTestId('pause-resume')).toBeVisible();
}
async function settings(page: Page) {
  await page.getByTestId('pause-settings').click();
  await expect(page.getByTestId('options-tab-controls')).toBeVisible();
}
for (const width of [1280, 640]) {
  test(`axe and minimum text size on eight screens at ${width}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: (width * 9) / 16 });
    const check = async (screen: string) =>
      test.step(screen, async () => {
        await expect.soft(scan(page, info, screen)).resolves.toBeUndefined();
      });
    await bootTestMode(page, hub);
    await check('gameplay');
    await pause(page);
    await check('pause');
    await settings(page);
    await check('settings');
    await page.getByTestId('options-tab-controls').click();
    await expect(page.getByTestId('bind-stim')).toBeVisible();
    await check('controls');
    await page.getByTestId('settings-close').click();
    await page.getByTestId('pause-resume').click();
    await page.evaluate(() => window.__game?.frame());
    await expect(page.getByTestId('pause-resume')).toBeHidden();
    for (const [key, screen, id] of [
      ['i', 'inventory', 'inventory-panel'],
      ['c', 'character', 'inv-col-character'],
    ] as const) {
      await page.keyboard.press(key);
      await page.evaluate(() => window.__game?.frame());
      await expect(page.getByTestId(id)).toBeVisible();
      await check(screen);
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('inventory-panel')).toBeHidden();
    }
    await openMerchant(page);
    await expect(page.getByTestId('station-panel')).toBeVisible();
    await check('station');
    await bootTestMode(page, `${hub}&title=1`);
    await expect(page.getByTestId('title-roster')).toBeVisible();
    await check('title');
  });
}
test('axe rejects and identifies an unnamed settings button', async ({ page }, info) => {
  await bootTestMode(page, hub);
  await pause(page);
  await settings(page);
  await page.getByTestId('options-tab-controls').evaluate((el) => {
    const button = document.createElement('button');
    button.id = 'unnamed-settings-button';
    el.parentElement?.after(button);
  });
  await expect(page.locator('#unnamed-settings-button')).toBeVisible();
  await expect(scan(page, info, 'negative')).rejects.toThrow(/button-name.*#unnamed-settings-button/);
});
async function openMerchant(page: Page) {
  const result = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw new Error('no hooks');
    const merchant = g.probe().stations.find((s) => s.kind === 'merchant');
    if (!merchant) throw new Error('no merchant');
    for (let n = 0; n < 200; n++) {
      const m = g.probe().stations.find((s) => s.kind === 'merchant');
      if (!m || m.dist < 1.6) break;
      g.setActions({ moveTo: { x: merchant.x, z: merchant.z } });
      g.step(6);
    }
    g.setActions({ moveTo: null, interact: true });
    await g.frame();

    return { open: g.probe().openStation };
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
}
