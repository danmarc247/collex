/** The index of a step gives a shot the same target as a look at every enemy in list order (Collex-jxca). */
import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { EnemyIndex, PointGrid } from '../../../src/sim/systems/projectilesIndex';
import { Body } from '../../../src/sim/world/traits';
import { playerPos, refSim, spawn } from './helpers';

// Also points outside the level (24 x 24 cells) and on the borders of the index cells.
const coordinate = fc.oneof(
  fc.double({ min: -6, max: 34, noNaN: true }),
  fc.integer({ min: -3, max: 16 }).map((i) => i * 2),
);
const point = fc.record({ x: coordinate, z: coordinate });

test('near finds every point in range, in list order', () => {
  const grid = new PointGrid();
  fc.assert(
    fc.property(
      fc.array(point, { maxLength: 600 }),
      point,
      fc.double({ min: 0, max: 5, noNaN: true }),
      (points, at, range) => {
        grid.reserve(points.length);
        points.forEach((p, i) => {
          grid.xs[i] = p.x;
          grid.zs[i] = p.z;
        });
        grid.link({ w: 24, h: 24 }, points.length);
        const found = [...grid.hits.subarray(0, grid.near(at.x, at.z, range))];
        expect(found).toEqual([...new Set(found)].sort((a, b) => a - b));
        const inRange = points.flatMap((p, i) =>
          Math.hypot(p.x - at.x, p.z - at.z) <= range - 1e-9 ? [i] : [],
        );
        expect(found).toEqual(expect.arrayContaining(inRange));
      },
    ),
    { numRuns: 300, seed: 7 },
  );
});

test('the first touched enemy is the first in the list, whatever is nearer', () => {
  const sim = refSim();
  const { x, z } = playerPos(sim);
  const crowd = Array.from({ length: 120 }, (_, i) => {
    const e = spawn(sim, i % 3 ? 'runner' : 'enforcer', x + ((i * 7) % 13) / 4, z + ((i * 5) % 11) / 4);
    if (i % 10 === 0) e.set(Body, { radius: 2.3 });
    return e;
  });
  // Holes and moved places in the list.
  for (let i = 0; i < crowd.length; i += 9) crowd[i]?.destroy();
  const index = new EnemyIndex();
  index.fill(sim);
  let touched = 0;
  for (let i = 0; i < 400; i++) {
    const at = { x: x - 2 + (i % 20) * 0.4, z: z - 2 + Math.floor(i / 20) * 0.4 };
    const spared = i % 2 ? index.list.slice(0, i % 40) : undefined;
    const first = index.firstTouch(at.x, at.z, 0.2, spared);
    expect(first).toBe(index.nextTouch(0, at.x, at.z, 0.2, spared));
    if (first >= 0) touched++;
  }
  expect(touched).toBeGreaterThan(100);
});

test('a floor without enemies has nothing to touch', () => {
  const index = new EnemyIndex();
  index.fill(refSim());
  expect(index.firstTouch(12, 12, 5, undefined)).toBe(-1);
});

test('growing for a fuller level forgets every point of the level before', () => {
  const grid = new PointGrid();
  const fill = (count: number, at: (i: number) => { x: number; z: number }) => {
    grid.reserve(count);
    for (let i = 0; i < count; i++) {
      const p = at(i);
      grid.xs[i] = p.x;
      grid.zs[i] = p.z;
    }
    grid.link({ w: 24, h: 24 }, count);
  };
  fill(200, (i) => ({ x: 1 + (i % 15) * 2, z: 1 + Math.floor(i / 15) * 2 }));
  // More than the first capacity of 256, all in one corner.
  fill(400, () => ({ x: 1, z: 1 }));
  expect(grid.near(21, 21, 3)).toBe(0);
  fill(5, () => ({ x: 1, z: 1 }));
  expect(grid.near(21, 21, 3)).toBe(0);
  expect([...grid.hits.subarray(0, grid.near(1, 1, 0.5))]).toEqual([0, 1, 2, 3, 4]);
});
