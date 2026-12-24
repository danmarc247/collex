import { describe, expect, test } from 'vitest';
import { interfaceDecay } from '../../../src/game/game/hudFrame';

describe('decay of the interface', () => {
  test('is zero at the start, grows with Friction and never passes one', () => {
    expect(interfaceDecay(0, 0)).toBe(0);
    const steps = Array.from({ length: 11 }, (_, i) => interfaceDecay(i / 10, 0));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1] ?? 1);
    expect(interfaceDecay(1, 1)).toBe(1);
  });

  test('Friction in quarter steps is monotone at fixed story progress', () => {
    for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
      const values = [0, 25, 50, 75, 100].map((f) => interfaceDecay(f / 100, progress));
      expect(values).toEqual([...values].sort((a, b) => a - b));
      expect(Math.max(...values)).toBeLessThanOrEqual(1);
    }
  });
  // Scenario: Friction only
  test('Friction alone reaches 60 percent, the story adds its share', () => {
    expect(interfaceDecay(0.5, 0)).toBeCloseTo(0.3);
    expect(interfaceDecay(1, 0)).toBeCloseTo(0.6);
    expect(interfaceDecay(0.5, 0.2)).toBeCloseTo(0.5);
  });
});
