/** openspec: art-direction-overhaul, minor-figure-look "Weight in reactions", "Hanging parts follow". */
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { Spring } from '../../../../src/game/view/actors/reactions/spring';

const runFor = (spring: Spring, frames: readonly number[], x = 1, v = 0) => {
  const s = new Float64Array([x, v]);
  for (const dt of frames) spring.step(dt).settle(s, 0);
  return s;
};

describe('Spring', () => {
  test('ends in the same place at any frame rate', () => {
    const spring = new Spring(6, 0.4);
    const at60 = runFor(spring, Array(12).fill(1 / 60));
    for (const fps of [20, 30, 120, 240]) {
      const s = runFor(spring, Array(fps / 5).fill(1 / fps));
      expect(s[0]).toBeCloseTo(at60[0] as number, 9);
      expect(s[1]).toBeCloseTo(at60[1] as number, 7);
    }
  });

  test('never grows, however uneven the frames are', () => {
    const frames = fc.array(fc.double({ min: 0, max: 0.5, noNaN: true }), { minLength: 1, maxLength: 60 });
    fc.assert(
      fc.property(frames, fc.double({ min: 0.5, max: 20, noNaN: true }), (dts, hz) => {
        const spring = new Spring(hz, 0.3);
        const w = hz * Math.PI * 2;
        const s = new Float64Array([1, 0]);
        let energy = 1;
        for (const dt of dts) {
          spring.step(dt).settle(s, 0);
          const now = (s[0] as number) ** 2 + ((s[1] as number) / w) ** 2;
          expect(now).toBeLessThanOrEqual(energy + 1e-9);
          energy = now;
        }
      }),
    );
  });

  test('a tip trails a body in motion, overshoots when it stops, and comes to rest', () => {
    const spring = new Spring(3, 0.35);
    for (const fps of [20, 60, 144]) {
      const s = new Float64Array(2);
      spring.step(1 / fps);
      for (let i = 0; i < fps; i++) spring.trail(s, 0, 1, Float64Array.of(4));
      expect(s[0]).toBeCloseTo((-2 * 0.35 * 4) / (3 * Math.PI * 2), 2);
      let most = 0;
      for (let i = 0; i < fps; i++) {
        spring.trail(s, 0, 1, Float64Array.of(0));
        most = Math.max(most, s[0] as number);
      }
      expect(most).toBeGreaterThan(0.03);
      for (let i = 0; i < fps; i++) spring.trail(s, 0, 1, Float64Array.of(0));
      expect(Math.abs(s[0] as number)).toBeLessThan(0.002);
    }
  });
});
