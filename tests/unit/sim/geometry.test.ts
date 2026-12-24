import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { pointToSegmentDistSq } from '../../../src/sim/math/segments';
import { angleDiff, turnToward } from '../../../src/sim/systems/internal';
import {
  rayCircleIntersection,
  raySegmentIntersection,
  reflectDirection,
} from '../../../src/sim/systems/laserPrism';
import {
  rayAabbIntersect,
  rayCircleIntersect,
  segmentsIntersect,
} from '../../../src/sim/systems/trapsAndDestructibles';

const coord = fc.integer({ min: -200, max: 200 }).map((v) => v / 10);
const point = fc.record({ x: coord, z: coord });
const angle = fc.double({ min: -Math.PI, max: Math.PI, noNaN: true });
const unit = angle.map((a) => ({ x: Math.cos(a), z: Math.sin(a) }));

describe('beam geometry', () => {
  test('reflection keeps unit length and reflecting twice restores the ray', () => {
    fc.assert(
      fc.property(unit, angle, (dir, normal) => {
        // Skip grazing rays, where the facing side of the double-sided facet is ambiguous.
        fc.pre(Math.abs(dir.x * Math.cos(normal) + dir.z * Math.sin(normal)) > 1e-3);
        const once = reflectDirection(dir, normal);
        expect(Math.hypot(once.x, once.z)).toBeCloseTo(1, 9);
        const twice = reflectDirection(once, normal);
        expect(twice.x).toBeCloseTo(dir.x, 9);
        expect(twice.z).toBeCloseTo(dir.z, 9);
      }),
      { seed: 7 },
    );
  });

  test('a reported segment hit lies on the segment', () => {
    fc.assert(
      fc.property(point, unit, point, point, (o, d, a, b) => {
        const t = raySegmentIntersection(o, d, a, b);
        if (t === null) return;
        expect(t).toBeGreaterThan(0);
        const hit = { x: o.x + d.x * t, z: o.z + d.z * t };
        expect(pointToSegmentDistSq(hit.x, hit.z, a.x, a.z, b.x, b.z)).toBeLessThan(1e-6);
      }),
      { seed: 8, numRuns: 300 },
    );
  });

  test('a reported circle hit lies on the rim, from inside and outside', () => {
    fc.assert(
      fc.property(point, unit, point, fc.integer({ min: 1, max: 50 }), (o, d, c, r) => {
        const t = rayCircleIntersection(o, d, c, r / 10);
        if (t === null) return;
        expect(t).toBeGreaterThan(0);
        expect(Math.hypot(o.x + d.x * t - c.x, o.z + d.z * t - c.z)).toBeCloseTo(r / 10, 6);
      }),
      { seed: 9, numRuns: 300 },
    );
  });
});

describe('trap and destructible hit tests', () => {
  test('box hit is the first point of the ray inside the box; a miss never enters it', () => {
    const inside = (x: number, z: number, m: number) =>
      x >= -2 - m && x <= 2 + m && z >= -1 - m && z <= 1 + m;
    fc.assert(
      fc.property(point, unit, (o, d) => {
        const t = rayAabbIntersect(o.x, o.z, d.x, d.z, -2, -1, 2, 1);
        if (t !== null) expect(inside(o.x + d.x * t, o.z + d.z * t, 1e-6)).toBe(true);
        for (let s = 0; s < (t ?? 40) - 0.05; s += 0.05)
          expect(inside(o.x + d.x * s, o.z + d.z * s, -1e-6)).toBe(false);
      }),
      { seed: 10, numRuns: 80 },
    );
  });

  test('circle: origin inside hits at 0, circle behind the ray is missed', () => {
    expect(rayCircleIntersect(0, 0, 1, 0, 0.2, 0, 1)).toBe(0);
    expect(rayCircleIntersect(0, 0, 1, 0, -5, 0, 1)).toBeNull();
    expect(rayCircleIntersect(0, 0, 1, 0, 5, 0, 1)).toBeCloseTo(4, 9);
  });

  test('segment crossing is symmetric in argument order', () => {
    fc.assert(
      fc.property(point, point, point, point, (a, b, c, d) => {
        const hit = segmentsIntersect(a.x, a.z, b.x, b.z, c.x, c.z, d.x, d.z);
        expect(segmentsIntersect(c.x, c.z, d.x, d.z, a.x, a.z, b.x, b.z)).toBe(hit);
        expect(segmentsIntersect(b.x, b.z, a.x, a.z, d.x, d.z, c.x, c.z)).toBe(hit);
      }),
      { seed: 11, numRuns: 300 },
    );
  });

  test('touching endpoints and collinear overlap count; collinear gaps do not', () => {
    expect(segmentsIntersect(0, 0, 2, 0, 2, 0, 2, 2)).toBe(true);
    expect(segmentsIntersect(0, 0, 2, 0, 1, 0, 3, 0)).toBe(true);
    expect(segmentsIntersect(0, 0, 1, 0, 2, 0, 3, 0)).toBe(false);
  });
});

test('turnToward takes the short way, never overshoots and stays wrapped', () => {
  const wide = fc.double({ min: -20, max: 20, noNaN: true });
  fc.assert(
    fc.property(wide, wide, fc.double({ min: 0.01, max: 1, noNaN: true }), (from, to, rate) => {
      const next = turnToward(from, to, rate);
      const before = Math.abs(angleDiff(to, from));
      expect(Math.abs(next)).toBeLessThanOrEqual(Math.PI + 1e-9);
      expect(Math.abs(angleDiff(next, from))).toBeLessThanOrEqual(rate + 1e-9);
      expect(Math.abs(angleDiff(to, next))).toBeCloseTo(Math.max(0, before - rate), 9);
    }),
    { seed: 12, numRuns: 300 },
  );
});
