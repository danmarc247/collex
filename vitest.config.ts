import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    testTimeout: 30_000,
    // Three eighths of the cores leave room for the browser tests and other sessions; CI has four.
    maxWorkers: Math.max(4, Math.floor(availableParallelism() * 0.375)),
    benchmark: { include: ['tests/bench/**/*.bench.ts'] },
    experimental: { recordDependencies: true },
  },
});
