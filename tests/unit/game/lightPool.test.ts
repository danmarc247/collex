import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { LightPool } from '../../../src/game/view/level/lights/lightPool';
import { LIGHT_POOL } from '../../../src/game/view/level/tuning';
import type { Level } from '../../../src/sim/level';

const light = (x: number) => ({ x, y: 3, z: 0, radius: 4, intensity: 1, color: 0xff0000 });
const make = (xs: number[], size: number) => {
  const level = { lights: xs.map(light) } as unknown as Level;
  const parent = new THREE.Group();
  const pool = new LightPool(level, size, parent);
  return { pool, parent, levels: new Float32Array(xs.length).fill(1) };
};
const xsOf = (pool: LightPool) =>
  pool.lights
    .filter((l) => l.intensity > 0)
    .map((l) => l.position.x)
    .sort((a, b) => a - b);

describe('LightPool', () => {
  test('the first frame lights the nearest lamps at full weight', () => {
    const { pool, levels } = make([30, 1, 10, 3], 2);
    pool.update(levels, 0, 0, 1 / 60);
    expect(xsOf(pool)).toEqual([1, 3]);
    expect([...pool.weights]).toEqual([0, 1, 0, 1]);
  });

  test('hysteresis keeps a lit lamp until another is clearly closer', () => {
    const { pool, levels } = make([0, 10], 1);
    pool.update(levels, 4, 0, 1 / 60);
    pool.update(levels, 5 + LIGHT_POOL.hysteresis / 2 - 0.1, 0, 1);
    expect(xsOf(pool)).toEqual([0]);
  });

  test('reassignment fades out before the slot moves, then fades in', () => {
    const { pool, levels } = make([0, 40], 1);
    pool.update(levels, 0, 0, 1 / 60);
    const half = LIGHT_POOL.fade / 2;
    pool.update(levels, 40, 0, half);
    expect(pool.lights[0]?.position.x).toBe(0);
    expect(pool.weights[0]).toBeCloseTo(0.5);
    pool.update(levels, 40, 0, half);
    expect(pool.lights[0]?.position.x).toBe(40);
    expect(pool.lights[0]?.intensity).toBe(0);
    pool.update(levels, 40, 0, half);
    expect(pool.weights[1]).toBeCloseTo(0.5);
  });

  test('flicker level scales intensity; surplus slots stay dark', () => {
    const { pool, levels } = make([1], 3);
    levels[0] = 0.5;
    pool.update(levels, 0, 0, 1 / 60);
    expect(pool.lights.map((l) => l.intensity)).toEqual([0.5 * LIGHT_POOL.intensityScale, 0, 0]);
  });

  test('a zero-size pool is inert and dispose detaches every light', () => {
    const empty = make([1], 0);
    empty.pool.update(empty.levels, 0, 0, 1);
    expect(empty.pool.weights[0]).toBe(0);
    const { pool, parent } = make([1], 2);
    expect(parent.children).toHaveLength(2);
    pool.dispose();
    expect(parent.children).toHaveLength(0);
    expect(pool.lights).toHaveLength(0);
  });
});
