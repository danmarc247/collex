import { expect, test } from 'vitest';
import { signalGeometry } from '../../../src/game/view/actors/foundry';

test.each([
  ['iris', 80, 0.45],
  ['wake', 288, 0.895],
  ['cage', 168, 1],
  ['rim', 240, 0.675],
  ['phase', 24, 0.54],
] as const)('%s stays inside the previous triangle and radius budget', (id, budget, radius) => {
  const geo = signalGeometry(id);
  const p = geo.getAttribute('position');
  const edges = geo.getIndex();
  if (!edges) throw new Error('missing indices');
  expect(edges.count / 3).toBeLessThanOrEqual(budget);
  expect(Math.max(...edges.array)).toBeLessThan(p.count);
  const radii = Array.from({ length: p.count }, (_, i) => Math.hypot(p.getX(i), p.getZ(i)));
  expect(Math.max(...radii)).toBeLessThanOrEqual(radius + 0.001);
  expect(Math.max(...radii)).toBeGreaterThan(radius * 0.94);
  geo.dispose();
});
