import { expect, test } from 'vitest';
import { separate, separationFor } from '../../../src/sim/systems/enemies/separation';
import { Position } from '../../../src/sim/world/traits';
import { must, playerPos, refSim, spawn } from './helpers';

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

test('a body centred on the player separates by both radii, even after a dodge', () => {
  const sim = refSim();
  const p = playerPos(sim);
  const enemy = spawn(sim, 'standin', p.x, p.z, { awake: true });
  const scratch = separationFor(sim.world, 1);
  scratch.xs[0] = p.x;
  scratch.zs[0] = p.z;
  scratch.rs[0] = 0.4;
  separate(sim, [enemy], 1, { ...p, r: 0.35 }, scratch);
  const at = must(enemy.get(Position));
  expect(Math.hypot(at.x - p.x, at.z - p.z)).toBeCloseTo(0.75, 4);
});
