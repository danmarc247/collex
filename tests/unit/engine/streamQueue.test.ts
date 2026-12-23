import { describe, expect, test } from 'vitest';
import { stepDitherReveal } from '../../../src/engine/assets/streamQueue';

describe('stepDitherReveal', () => {
  test('advances monotonically from 0 to 1 over durationMs and clamps at 1', () => {
    let reveal = 0;
    const steps: number[] = [];

    for (let i = 0; i < 5; i++) {
      reveal = stepDitherReveal(reveal, 55, false);
      steps.push(reveal);
    }

    expect(steps[0]).toBeCloseTo(0.25, 6);
    expect(steps[1]).toBeCloseTo(0.5, 6);
    expect(steps[2]).toBeCloseTo(0.75, 6);
    expect(steps[3]).toBeCloseTo(1, 6);
    expect(steps[4]).toBe(1);

    // Zero or negative dtMs never moves reveal backwards.
    expect(stepDitherReveal(0.4, 0, false)).toBe(0.4);
    expect(stepDitherReveal(0.4, -16, false)).toBe(0.4);

    // Custom duration support.
    expect(stepDitherReveal(0, 150, false, 300)).toBeCloseTo(0.5, 6);
  });

  test('snaps immediately to 1 when reducedMotion is true', () => {
    expect(stepDitherReveal(0, 16.67, true)).toBe(1);
    expect(stepDitherReveal(0.35, 0, true)).toBe(1);
  });
});
