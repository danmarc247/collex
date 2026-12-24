import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { Claimed, Route, Spacing } from '../../../src/sim/level/scatterAdapter';

test('only the adapter imports the exact locked release', () => {
  const name = '@homie-rocks/scatter';
  const read = (file: string) => readFileSync(file, 'utf8');
  expect(JSON.parse(read('package.json')).dependencies[name]).toBe('0.1.0');
  const lock = JSON.parse(read('package-lock.json')).packages;
  expect(lock[''].dependencies[name]).toBe('0.1.0');
  expect(lock[`node_modules/${name}`].version).toBe('0.1.0');
  // The debug registry and profiler name the package without importing it.
  const importsScatter =
    /\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\(\s*)['"`]@homie-rocks\/scatter(?:[/'"`])/;
  expect(
    readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(
      (f) => f.endsWith('.ts') && importsScatter.test(read(`src/${f}`)),
    ),
  ).toEqual(['sim/level/scatterAdapter.ts']);
});
test('claimed discs include the candidate radius', () => {
  const claims = new Claimed();
  claims.claim(10, 10, 1);
  expect(claims.blocked(11.2, 10, 0.4)).toBe(true);
  expect(claims.blocked(11.5, 10, 0.4)).toBe(false);
});
test('route padding applies to the whole polyline including ends and duplicate points', () => {
  const route = new Route(
    [
      { x: 10, z: 10 },
      { x: 40, z: 10 },
      { x: 40, z: 10 },
      { x: 40, z: 20 },
    ],
    2.4,
  );
  expect(route.blocked(25, 12.7, 0.4)).toBe(true);
  expect(route.blocked(25, 13, 0.4)).toBe(false);
  expect(route.blocked(42, 19, 0.4)).toBe(true);
  expect(route.blocked(43, 23, 0.4)).toBe(false);
  expect(route.blocked(8, 10, 0.4)).toBe(true);
});
test('solid pairs need 1.1 metres and other pairs need 0.7 metres', () => {
  const spacing = new Spacing([{ x: 0, z: 0, solid: true }]);
  expect(spacing.blocked(1.09, 0, true)).toBe(true);
  expect(spacing.blocked(1.1, 0, true)).toBe(false);
  expect(spacing.blocked(0.7, 0, false)).toBe(false);
  spacing.claim(4, 0, false);
  expect(spacing.blocked(4.69, 0, true)).toBe(true);
  expect(spacing.blocked(4.8, 0, true)).toBe(false);
});
test('incremental grid decisions agree with direct distances during placement', () => {
  const rng = createRng(7);
  const points: { x: number; z: number; solid: boolean }[] = [];
  const spacing = new Spacing([]);
  for (let i = 0; i < 1200; i++) {
    const x = rng.range(-15, 15),
      z = rng.range(-15, 15),
      solid = rng.chance(0.5);
    const blocked = points.some((p) => Math.hypot(x - p.x, z - p.z) < (solid && p.solid ? 1.1 : 0.7));
    expect(spacing.blocked(x, z, solid)).toBe(blocked);
    if (!blocked) {
      spacing.claim(x, z, solid);
      points.push({ x, z, solid });
    }
  }
  expect(points.length).toBeGreaterThan(300);
});
