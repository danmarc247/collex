/** openspec: hero-movement-and-locomotion-feel, "Turning and accelerating apply damped rig lean". */
import { describe, expect, test } from 'vitest';
import { HERO_LEAN, HeroLean } from '../../../src/game/view/actors/heroLean';

const DT = 1 / 60;
function run(lean: HeroLean, frames: number, vx: number, vz: number, facing: number, dt = DT): void {
  for (let i = 0; i < frames; i++) lean.follow(vx, vz, facing, dt, false);
}

describe('Hero lean', () => {
  test('leans forward when starting, back when stopping, and stands upright at a steady speed', () => {
    const lean = new HeroLean();
    run(lean, 5, 0, 7.8, 0);
    expect(lean.pitch).toBeGreaterThan(0.02);
    expect(lean.roll).toBeCloseTo(0, 9);
    run(lean, 120, 0, 7.8, 0);
    expect(lean.pitch).toBeCloseTo(0, 3);
    run(lean, 5, 0, 0, 0);
    expect(lean.pitch).toBeLessThan(-0.02);
    run(lean, 120, 0, 0, 0);
    expect(lean.pitch).toBeCloseTo(0, 3);
  });

  test('leans to the inner side of a turn', () => {
    // Facing +z, the figure's own +x side points to world +x.
    for (const side of [1, -1]) {
      const lean = new HeroLean();
      run(lean, 120, 0, 7.8, 0);
      for (let i = 1; i <= 8; i++) {
        const yaw = side * i * 0.15;
        lean.follow(Math.sin(yaw) * 7.8, Math.cos(yaw) * 7.8, yaw, DT, false);
      }
      expect(Math.sign(lean.roll)).toBe(-side);
      expect(Math.abs(lean.roll)).toBeGreaterThan(0.01);
    }
  });

  test('a faster turn leans further', () => {
    const turned = (rate: number) => {
      const lean = new HeroLean();
      run(lean, 120, 0, 7.8, 0);
      for (let i = 1; i <= 8; i++)
        lean.follow(Math.sin(i * rate) * 7.8, Math.cos(i * rate) * 7.8, i * rate, DT, false);
      return Math.abs(lean.roll);
    };
    expect(turned(0.08)).toBeGreaterThan(turned(0.03));
  });

  test('stays small, starts softly and does not depend on the frame rate', () => {
    const fast = new HeroLean();
    const slow = new HeroLean();
    fast.follow(0, 7.8, 0, DT, false);
    expect(fast.pitch).toBeLessThan(HERO_LEAN.max / 2);
    fast.rest();
    const a = new HeroLean();
    for (let i = 0; i < 400; i++) {
      a.follow(i % 40 < 20 ? 9 : -9, 0, i * 0.1, DT, false);
      expect(Math.hypot(a.pitch, a.roll)).toBeLessThanOrEqual(HERO_LEAN.max + 1e-9);
    }
    const b = new HeroLean();
    run(b, 12, 0, 7.8, 0, 1 / 120);
    run(slow, 6, 0, 7.8, 0, 1 / 60);
    expect(Math.abs(b.pitch - slow.pitch)).toBeLessThan(0.01);
  });

  test('returns upright in a dodge and at once with reduced motion', () => {
    const lean = new HeroLean();
    run(lean, 5, 0, 7.8, 0);
    const before = lean.pitch;
    for (let i = 0; i < 30; i++) lean.follow(0, 12, 0, DT, true);
    expect(lean.pitch).toBeLessThan(before / 20);
    run(lean, 5, 9, 0, 0);
    lean.rest();
    expect([lean.pitch, lean.roll]).toEqual([0, 0]);
  });
});
