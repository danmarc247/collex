import { expect, test } from 'vitest';
import { inv, refSim } from '../../sim/helpers';
import { encounter } from './encounter';

test('equipment comparisons share opponents, keep empty slots empty and record actual damage', () => {
  const earned = inv(refSim()).equipped;
  const opts = { level: 30, seed: 7, weapon: 'rifle', kind: 'pack', earned } as const;
  const weak = encounter({ ...opts, profile: 'empty' });
  const strong = encounter({ ...opts, profile: 'high' });
  expect(weak.enemies).toEqual(strong.enemies);
  expect(weak.stats.weapon).toBe('baton');
  expect(strong.stats.weapon).toBe('rifle');
  expect(strong.result).toBe('won');
  expect(strong.steps).toBeLessThan(weak.steps);
  expect(weak.dealt).toBeGreaterThan(0);
});

test('late Zone trial faces the registered boss and ends at its death', () => {
  const earned = inv(refSim()).equipped;
  const trial = encounter({ level: 30, seed: 7, weapon: 'shotgun', kind: 'boss', profile: 'high', earned });
  expect(trial.enemies).toEqual([['understudy', expect.any(Number), expect.any(Number)]]);
  expect(trial.boss).toBeDefined();
  expect(trial.result).toBe('won');
});
