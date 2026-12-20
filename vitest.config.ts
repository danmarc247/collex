import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    testTimeout: 30_000,
    maxWorkers: 4,
    benchmark: { include: ['tests/bench/**/*.bench.ts'] },
    experimental: { recordDependencies: true },
  },
});
