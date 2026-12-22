import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import { e2eDir, e2ePort as PORT } from './scripts/e2e-config.ts';

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: e2eDir ? `${e2eDir}/results` : 'test-results',
  snapshotPathTemplate: 'tests/golden/{arg}{ext}',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  timeout: 120_000,
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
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
