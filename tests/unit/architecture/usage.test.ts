import { afterEach, expect, test } from 'vitest';
import { MAX_USAGE_ENTRIES, resetUsage, usageCount } from '../../../src/shared/usage';
import * as simulation from '../../../src/sim/core/usage';

afterEach(resetUsage);

test('the simulation can only report adapter calls, never read or reset session totals', () => {
  expect(Object.keys(simulation)).toEqual(['markUsed']);
  simulation.markUsed('yuka');
  expect(usageCount('yuka')).toBe(1);
});

test('session counters stay bounded while existing adapters keep counting', () => {
  for (let i = 0; i < MAX_USAGE_ENTRIES; i++) simulation.markUsed(String(i));
  simulation.markUsed('overflow');
  simulation.markUsed('0');
  expect(usageCount('overflow')).toBe(0);
  expect(usageCount('0')).toBe(2);
  resetUsage();
  expect(usageCount('0')).toBe(0);
  simulation.markUsed('overflow');
  expect(usageCount('overflow')).toBe(1);
});
