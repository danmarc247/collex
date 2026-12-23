import { expect, test } from 'vitest';
import { hexToWorld } from '../../src/sim/hex';
import { fillField, UNREACHABLE } from '../../src/sim/nav';
import { createRng } from '../../src/sim/rng';
import { routeBetween } from '../../src/sim/route';

test('Largest grid', async ({ bench }) => {
  const w = 176;
  const walk = new Uint8Array(w * w).fill(1);
  const rng = createRng(7);
  const goal = walk.length - 1;
  const cells = Array.from({ length: goal - 1 }, (_, i) => i + 1);
  rng.shuffle(cells);
  for (const i of cells.slice(0, Math.round(walk.length * 0.2))) walk[i] = 0;
  const nav = { w, h: w, walk, dist: new Uint16Array(w * w), target: -1 };
  const start = hexToWorld(0, 0);
  const fill = () => fillField(nav, goal, nav.dist, UNREACHABLE);
  const route = () => routeBetween(nav, nav.dist, start.x, start.z);
  fill();
  expect(route().at(-1)).toEqual(hexToWorld(w - 1, w - 1));
  const results = await bench.compare(
    bench('fill', fill),
    bench('descent and smoothing', () => {
      route();
    }),
  );
  console.log('Largest grid median (ms)', {
    fill: results.get('fill')?.latency?.p50,
    descent: results.get('descent and smoothing')?.latency?.p50,
  });
  expect(results.get('fill')?.latency?.p50).toBeLessThan(2);
  expect(results.get('descent and smoothing')?.latency?.p50).toBeLessThan(0.3);
});
