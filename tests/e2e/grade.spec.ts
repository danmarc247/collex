import { expect, type Page, test } from '@playwright/test';
import { bootTestMode } from './gameBoot';

async function capture(page: Page, query: string, webgpu = false) {
  const errors = await bootTestMode(
    page,
    `/?test=1&seed=7&quality=mid&forceWebGL=${webgpu ? 0 : 1}&${query}`,
  );
  const result = await page.evaluate(async () => {
    const g = window.__game;
    if (!g) throw Error('Missing game hooks');
    await g.setCamera('hero');
    await g.frame();
    return { backend: g.snapshot().backend, grade: g.probe().grade };
  });
  expect(errors).toEqual([]);
  expect(result.backend).toBe(webgpu ? 'webgpu' : 'webgl2');
  return { ...result, frame: await page.screenshot({ style: '.hud {visibility:hidden!important}' }) };
}

test('cyanotype override is fully graded on the first frame and replays identically', async ({ page }) => {
  const url = 'scene=sector&tileset=cyanotype_vault';
  const a = await capture(page, url);
  expect(a.grade).toEqual({ saturation: 0.95, lift: [0, 0.004, 0.013], blend: 1 });
  const b = await capture(page, url);
  expect(b.frame.equals(a.frame)).toBe(true);
});

test('neutral reference matches the ungraded renderer', async ({ page }) => {
  const a = await capture(page, 'scene=reference&grade=0');
  const b = await capture(page, 'scene=reference&grade=1');
  expect(a.grade).toBeUndefined();
  expect(b.grade).toEqual({ saturation: 1, lift: [0, 0, 0], blend: 1 });
  expect(b.frame.equals(a.frame)).toBe(true);
});

test('corroded noir uses the grade on WebGL 2', async ({ page }) => {
  const a = await capture(page, 'scene=sector&tileset=corroded_noir');
  expect(a.grade).toEqual({ saturation: 0.7, lift: [0, 0.001, 0.003], blend: 1 });
});

if (process.env.VITE_GRADE_WEBGPU === '1') {
  test('corroded noir boots with the grade on WebGPU', async ({ playwright }) => {
    const browser = await playwright.chromium.launch({
      args: [
        '--enable-unsafe-webgpu',
        '--use-vulkan=swiftshader',
        '--use-angle=vulkan',
        '--enable-features=Vulkan',
        '--disable-vulkan-surface',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ],
    });
    try {
      const page = await browser.newPage({
        baseURL: test.info().project.use.baseURL,
        viewport: { width: 640, height: 360 },
      });
      const a = await capture(page, 'scene=sector&tileset=corroded_noir', true);
      expect(a.grade).toEqual({ saturation: 0.7, lift: [0, 0.001, 0.003], blend: 1 });
    } finally {
      await browser.close();
    }
  });
}
