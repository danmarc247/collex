import { expect, test } from 'vitest';
import { separate, separationFor } from '../../../src/sim/systems/enemies/separation';
import { refSim } from './helpers';

test('separation buffers grow independently, reuse storage and clear stale cell indices', () => {
  const a = refSim(13);
  const b = refSim(14);
  const first = separationFor(a.world, 1);
  first.xs[0] = 17;
  const other = separationFor(b.world, 1);
  expect(other.xs).not.toBe(first.xs);
  expect(other.xs[0]).toBe(0);
  expect(separationFor(a.world, 0)).toBe(first);
  const larger = separationFor(a.world, first.xs.length + 1);
  expect(larger.xs.length).toBeGreaterThan(first.xs.length);
  expect(separationFor(a.world, 1)).toBe(larger);
  expect(separationFor(b.world, 1)).toBe(other);
  separate(a, [], 0, null, larger);
  const grid = larger.head;
  grid[0] = 17;
  separate(a, [], 0, null, larger);
  expect(larger.head).toBe(grid);
  expect(grid[0]).toBe(-1);
});
