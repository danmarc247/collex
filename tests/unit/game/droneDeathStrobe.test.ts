import { describe, expect, it } from 'vitest';
import { dyingDroneFlash } from '../../../src/game/view/actors/drones';

describe('dyingDroneFlash photosensitivity guard', () => {
  it('produces a smooth, monotonically non-increasing fade with no strobing when calm is true', () => {
    let prev = Number.POSITIVE_INFINITY;
    for (let step = 0; step < 30; step++) {
      const f = Math.min(1, step / 24);
      const val = dyingDroneFlash(f, step, true);
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(prev + 1e-9);
      expect(val).toBeLessThanOrEqual(1.5);
      prev = val;
    }
    expect(dyingDroneFlash(1, 24, true)).toBe(0);
  });

  it('preserves the energetic spark flash when calm is false', () => {
    expect(dyingDroneFlash(0.1, 0, false)).toBeGreaterThan(2);
    expect(dyingDroneFlash(1, 24, false)).toBe(0);
  });
});
