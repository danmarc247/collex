import { expect, type Page } from '@playwright/test';

/** Allow refresh jitter around a 60 Hz interval (16.67 ms). CPU and hitch limits stay independent. */
export const FRAME_P95_MS = 17.5;

export const hardware = process.env.COLLEX_PERF === '1';

// Leave unrelated tests and their screenshot goldens on the default software renderer.
export const combatOptions = hardware
  ? {
      viewport: { width: 640, height: 360 },
      headless: false,
      launchOptions: {
        args:
          process.env.GALLIUM_DRIVER === 'd3d12'
            ? ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist']
            : [],
      },
    }
  : { viewport: { width: 160, height: 90 } };

/** Refuse software fallback when collecting hardware frame budgets. */
export async function checkPerfRenderer(page: Page): Promise<void> {
  if (!hardware) return;
  const renderer = await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('#game')?.getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  });
  console.log('WebGL renderer', renderer);
  expect(renderer, 'Cannot identify the game renderer').toBeTruthy();
  expect(renderer).not.toMatch(/swiftshader|llvmpipe|softpipe|software|basic render driver/i);
}
