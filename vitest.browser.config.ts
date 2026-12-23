import { existsSync } from 'node:fs';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// Firefox input checks use Playwright's own browser without Chromium GPU flags.
const firefox = process.env.COLLEX_TEST_BROWSER === 'firefox';

export default defineConfig({
  // Worktrees link the shared node_modules; a cache in there is re-bundled by every other worktree's
  // run, and a test file half way through then loads two copies of three. Keep one per checkout.
  cacheDir: firefox ? '.vite-browser/firefox' : '.vite-browser',
  optimizeDeps: {
    include: [
      'stats-gl',
      'three/addons/inspector/Inspector.js',
      '@homie-rocks/scatter/corridor.js',
      '@homie-rocks/scatter/discindex.js',
      '@homie-rocks/scatter/keepout.js',
    ],
  },
  test: {
    include: ['tests/browser/**/*.browser.test.ts'],
    testTimeout: 60_000,
    setupFiles: ['tests/browser/fixtures/patientWaits.ts'],
    expect: { poll: { timeout: 5000 } },
    maxWorkers: 2,
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      provider: playwright({
        contextOptions: process.env.VITE_GLYPH_SHOTS ? { deviceScaleFactor: 2 } : undefined,
        launchOptions: firefox
          ? undefined
          : {
              channel:
                process.env.COLLEX_BROWSER_CHANNEL ??
                (existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ||
                existsSync('/usr/bin/google-chrome')
                  ? 'chrome'
                  : undefined),
              args: [
                '--enable-unsafe-swiftshader',
                '--ignore-gpu-blocklist',
                ...(process.env.VITE_GRADE_WEBGPU === '1'
                  ? [
                      '--enable-unsafe-webgpu',
                      '--use-vulkan=swiftshader',
                      '--use-angle=vulkan',
                      '--enable-features=Vulkan',
                      '--disable-vulkan-surface',
                    ]
                  : ['--use-angle=swiftshader']),
              ],
            },
      }),
      instances: [{ browser: firefox ? 'firefox' : 'chromium' }],
    },
  },
});
