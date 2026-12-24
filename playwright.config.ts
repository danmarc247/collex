import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import { e2eDir, e2eWorkers, e2ePort as PORT } from './scripts/e2e-config.ts';

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: e2eDir ? `${e2eDir}/results` : 'test-results',
  snapshotPathTemplate: 'tests/golden/{arg}{ext}',
  fullyParallel: false,
  workers: e2eWorkers(process.env),
  retries: 0,
  reporter: [['list']],
  timeout: 120_000,
  // Measured on 24 Dec 2026, in pixels that differ by more than this threshold: two loads, and Chrome 158
  // against 161: 0. The software renderer with other browser flags: up to 19. Light 20 % darker: 503 or more in
  // every scene. One missing prop: 386 or more. The default threshold of 0.2 sees none of the darker light.
  expect: { toHaveScreenshot: { threshold: 0.05, maxDiffPixels: 100 } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 640, height: 360 },
    channel:
      process.env.COLLEX_BROWSER_CHANNEL ??
      (existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ||
      existsSync('/usr/bin/google-chrome')
        ? 'chrome'
        : undefined),
    headless: true,
    trace: 'off',
    launchOptions: {
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    // Dev-less production build served by Vite preview; test hooks switch on with ?test=1.
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
