import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { test } from 'vitest';

test('destroyed worlds and their tactics, separation and skill caches are collectible across 20 cycles', () => {
  // Expose GC only in the probe, keeping normal test workers and production builds unchanged.
  execFileSync(
    process.execPath,
    [
      '--expose-gc',
      '--input-type=module',
      '--eval',
      `
    import { runnerImport } from 'vite';
    const { module } = await runnerImport('./tests/unit/sim/worldCollectionProbe.ts', { configFile: false });
    await module.checkWorldCollection();
  `,
    ],
    { cwd: resolve(import.meta.dirname, '../../..'), timeout: 25000 },
  );
});
