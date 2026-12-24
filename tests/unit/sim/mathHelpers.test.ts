/** The shared math helpers of the simulation. The old copies below prove that the merge changed no result (Collex-00l6). */
import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { isInvulnPulseActive, isPulseActive } from '../../../src/sim/enemies/affixPulse';
import { angleDiff, DEG, normalizeAngleRad, TAU } from '../../../src/sim/math/angles';
import { round1, round2, round3, round4 } from '../../../src/sim/math/rounding';
import { pointToSegmentDistance, pointToSegmentDistSq } from '../../../src/sim/math/segments';

const RUNS = 20_000;

describe('normalizeAngleRad', () => {
  test.each([
    [0, 0],
    [90, 90],
    [180, -180],
    [-180, -180],
    [270, -90],
    [-270, 90],
    [725, 5],
    [-725, -5],
  ])('%i degrees become %i', (from, to) => {
    expect(normalizeAngleRad(from * DEG) / DEG).toBeCloseTo(to, 9);
  });

  test('never leaves half a turn to either side', () => {
    for (let a = -5 * TAU; a <= 5 * TAU; a += 0.37) {
      const wrapped = normalizeAngleRad(a);
      expect(Math.abs(wrapped)).toBeLessThanOrEqual(Math.PI);
      expect(Math.cos(wrapped - a)).toBeCloseTo(1, 9);
    }
  });
});

describe('pointToSegmentDistance', () => {
  test.each([
    ['beside the line', [5, 3, 0, 0, 10, 0], 3],
    ['on the line', [4, 0, 0, 0, 10, 0], 0],
    ['before the start', [-3, 4, 0, 0, 10, 0], 5],
    ['behind the end', [13, -4, 0, 0, 10, 0], 5],
    ['a line without length', [3, 4, 0, 0, 0, 0], 5],
    ['a line shorter than 0.03 mm counts as a point', [3, 4, 0, 0, 0.00003, 0], 5],
  ] as const)('%s', (_name, [px, py, ax, ay, bx, by], distance) => {
    expect(pointToSegmentDistance(px, py, ax, ay, bx, by)).toBe(distance);
  });
});

/** Counts inputs where a merged helper differs from the copy it replaced, by a single bit or more. */
const differing = (seed: number, same: (r: () => number) => boolean): number => {
  const rng = createRng(seed);
  let bad = 0;
  for (let i = 0; i < RUNS; i++) if (!same(() => rng.range(-40, 40))) bad++;
  return bad;
};

describe('the merged helpers return exactly what the copies returned', () => {
  test('angle difference of the simulation core and of the boss patterns', () => {
    const core = (a: number, b: number): number => {
      let d = (a - b) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      else if (d < -Math.PI) d += Math.PI * 2;
      return d;
    };
    const boss = (a: number, b: number): number => {
      let d = (a - b) % TAU;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      return d;
    };
    const same = (a: number, b: number) =>
      Object.is(angleDiff(a, b), core(a, b)) && Object.is(angleDiff(a, b), boss(a, b));
    expect(differing(1, (r) => same(r(), r()))).toBe(0);
    for (const edge of [0, Math.PI, -Math.PI, TAU, -TAU, 3 * Math.PI]) expect(same(edge, 0)).toBe(true);
  });

  test('segment distance of the boss patterns, also for tiny segments', () => {
    const boss = (px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number => {
      const vx = x2 - x1;
      const vz = z2 - z1;
      const lenSq = vx * vx + vz * vz;
      if (lenSq <= 1e-12) return Math.hypot(px - x1, pz - z1);
      const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / lenSq));
      const projX = x1 + vx * t;
      const projZ = z1 + vz * t;
      return Math.hypot(px - projX, pz - projZ);
    };
    const same = (scale: number) => (r: () => number) => {
      const [px, pz, ax, az] = [r(), r(), r(), r()];
      const [bx, bz] = [ax + r() * scale, az + r() * scale];
      return Object.is(pointToSegmentDistance(px, pz, ax, az, bx, bz, 1e-12), boss(px, pz, ax, az, bx, bz));
    };
    for (const scale of [1, 1e-6, 1e-8, 0]) expect(differing(2, same(scale))).toBe(0);
  });

  test('squared segment distance of the laser prism', () => {
    const prism = (px: number, pz: number, ax: number, az: number, bx: number, bz: number): number => {
      const abx = bx - ax;
      const abz = bz - az;
      const apx = px - ax;
      const apz = pz - az;
      const abLenSq = abx * abx + abz * abz;
      if (abLenSq <= 1e-12) return apx * apx + apz * apz;
      const t = Math.max(0, Math.min(1, (apx * abx + apz * abz) / abLenSq));
      const dx = px - (ax + abx * t);
      const dz = pz - (az + abz * t);
      return dx * dx + dz * dz;
    };
    const same = (scale: number) => (r: () => number) => {
      const [px, pz, ax, az] = [r(), r(), r(), r()];
      const [bx, bz] = [ax + r() * scale, az + r() * scale];
      return Object.is(pointToSegmentDistSq(px, pz, ax, az, bx, bz), prism(px, pz, ax, az, bx, bz));
    };
    for (const scale of [1, 1e-6, 1e-8, 0]) expect(differing(3, same(scale))).toBe(0);
  });

  test('rounding, also below zero', () => {
    const same = (v: number) =>
      Object.is(round1(v), Math.round(v * 10) / 10) &&
      Object.is(round2(v), Math.round(v * 100) / 100) &&
      Object.is(round3(v), Math.round(v * 1000) / 1000) &&
      Object.is(round4(v), Math.round(v * 1e4) / 1e4);
    expect(differing(4, (r) => same(r()))).toBe(0);
    expect([round1(0.25), round2(-1.005), round3(2.0005), round4(0.00005)]).toEqual([0.3, -1, 2.001, 0.0001]);
  });

  test('affix pulse of Sectors II to IV', () => {
    const old = (step: number, cycle: number, active: number): boolean => {
      if (cycle <= 0 || active <= 0) return false;
      const normalizedStep = Math.max(0, Math.floor(step));
      return normalizedStep % cycle < active;
    };
    for (const [cycle, active] of [
      [240, 60],
      [1, 1],
      [0, 5],
      [5, 0],
    ] as const) {
      for (let step = -3; step < 600; step += 0.5) {
        expect(isPulseActive(step, cycle, active)).toBe(old(step, cycle, active));
        expect(isInvulnPulseActive({ pulseCycleSteps: cycle, pulseInvulnSteps: active }, step)).toBe(
          old(step, cycle, active),
        );
      }
    }
    expect(isInvulnPulseActive(null, 0)).toBe(false);
  });
});
