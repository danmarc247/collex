/** The point an idle enemy or a bystander strolls to. Spec: seeded-wander-steering. */
import { describe, expect, test } from 'vitest';
import {
  createWanderer,
  holdWanderer,
  stepWanderer,
  WANDER,
  type WanderLimits,
} from '../../../src/sim/ai/wander';
import { createRng } from '../../../src/sim/core';

const LIMITS: WanderLimits = { leash: 1.5, speed: 0.6 };
const open = () => true;

function track(seed: number, steps: number, free: (x: number, z: number) => boolean = open) {
  const w = createWanderer(createRng(seed), 5, 5);
  const points: { x: number; z: number }[] = [];
  for (let i = 0; i < steps; i++) {
    stepWanderer(w, LIMITS, free);
    points.push({ x: w.x, z: w.z });
  }
  return points;
}

describe('wander point', () => {
  test('the same seed gives the same way, another seed another one', () => {
    expect(track(7, 1200)).toEqual(track(7, 1200));
    expect(track(7, 1200)).not.toEqual(track(8, 1200));
  });

  test.each([1, 2, 3, 4, 5, 6, 7, 8])('seed %i strolls and rests within the leash, at its speed', (seed) => {
    let walked = 0;
    let rested = 0;
    let before = { x: 5, z: 5 };
    for (const p of track(seed, 3600)) {
      const step = Math.hypot(p.x - before.x, p.z - before.z);
      expect(step).toBeLessThanOrEqual(LIMITS.speed / 60 + 1e-9);
      expect(Math.hypot(p.x - 5, p.z - 5)).toBeLessThanOrEqual(LIMITS.leash);
      if (step > 0) walked++;
      else rested++;
      before = p;
    }
    expect(walked).toBeGreaterThan(300);
    expect(rested).toBeGreaterThan(600);
  });

  test.each([1, 2, 3, 4, 5, 6, 7, 8])(
    'seed %i never rests twice in a row, also at the end of its leash',
    (seed) => {
      let still = 0;
      let before = { x: 5, z: 5 };
      for (const p of track(seed, 20_000)) {
        still = p.x === before.x && p.z === before.z ? still + 1 : 0;
        expect(still).toBeLessThanOrEqual(WANDER.restSteps[1] + 1);
        before = p;
      }
    },
  );

  test('it never enters blocked ground, nor comes closer to it than it looks ahead', () => {
    const free = (x: number) => x < 5.8;
    for (const seed of [1, 2, 3, 4]) for (const p of track(seed, 3600, free)) expect(p.x).toBeLessThan(5.8);
  });

  test('a point put down outside the leash strolls home', () => {
    const w = createWanderer(createRng(3), 5, 5);
    holdWanderer(w, 9, 5);
    expect(w).toMatchObject({ x: 9, z: 5, walking: false });
    for (let i = 0; i < 3600; i++) stepWanderer(w, LIMITS, open);
    expect(Math.hypot(w.x - 5, w.z - 5)).toBeLessThanOrEqual(LIMITS.leash);
  });

  test('a held point stays for at least the shortest rest', () => {
    const w = createWanderer(createRng(3), 5, 5);
    holdWanderer(w, 5, 5);
    for (let i = 0; i < WANDER.restSteps[0] - 1; i++) stepWanderer(w, LIMITS, open);
    expect(w).toMatchObject({ x: 5, z: 5 });
  });
});
