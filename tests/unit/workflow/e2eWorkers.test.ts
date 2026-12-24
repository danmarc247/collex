import { expect, test } from 'vitest';
import { e2eWorkers } from '../../../scripts/e2e-config';

test('Playwright runs serially by default and always for hardware timings', () => {
  expect(e2eWorkers({})).toBe(1);
  expect(e2eWorkers({ COLLEX_E2E_WORKERS: '3' })).toBe(3);
  expect(e2eWorkers({ COLLEX_E2E_WORKERS: '3', COLLEX_PERF: '1' })).toBe(1);
  for (const value of ['0', '-1', '1.5', 'many']) {
    expect(() => e2eWorkers({ COLLEX_E2E_WORKERS: value })).toThrow(/COLLEX_E2E_WORKERS/);
  }
});
