/** The light K-04 carries keeps to the limits of the photosensitive-safety spec. */
import { describe, expect, test } from 'vitest';
import { computePlayerGlowState } from '../../../src/game/view/actors/playerGlow';
import type { AilmentsSnapshot } from '../../../src/sim/systems/ailments';
import { mostFlashes } from '../fixtures/flashes';

const slot = (stacks: number) => ({
  active: stacks > 0,
  buildup: 0,
  threshold: 100,
  stacks,
  remainingSteps: 60,
  immunitySteps: 0,
});
const suffering = (burn: number, poison: number, shock: number): AilmentsSnapshot =>
  ({ burn: slot(burn), poison: slot(poison), shock: slot(shock) }) as AilmentsSnapshot;

const CASES: [string, AilmentsSnapshot, number][] = [
  ['burn', suffering(3, 0, 0), 1],
  ['poison', suffering(0, 3, 0), 1],
  ['shock', suffering(0, 0, 3), 1],
  ['burn and shock', suffering(3, 0, 3), 1],
  ['all three', suffering(3, 3, 3), 1],
  ['low health', suffering(0, 0, 0), 0.05],
];
const levels = (ailments: AilmentsSnapshot, hpRatio: number, reduceFlashing: boolean) =>
  Array.from({ length: 1200 }, (_, tick) => {
    const s = computePlayerGlowState({ ailments, hpRatio, time: tick / 60, reduceFlashing });
    return { light: s.lightIntensity, body: s.emissiveStrength, hex: s.lightHex };
  });

/** Most flashes within 60 ticks, with the brightest level of the series as full brightness. */
const flashes = (series: readonly number[]) => {
  const full = Math.max(...series);
  return mostFlashes(series.map((v) => v / full));
};

describe("the hero's light", () => {
  test('the counter sees the swings of a strobe', () => {
    expect(flashes(Array.from({ length: 120 }, (_, t) => (t % 10 < 5 ? 1 : 0.3)))).toBeGreaterThan(5);
  });

  // Scenario: Ailment light stays within the flash limit
  test.each(CASES)('Every flicker kind: %s flashes at most 3 times a second', (_, ailments, hp) => {
    const series = levels(ailments, hp, false);
    expect(flashes(series.map((s) => s.light))).toBeLessThanOrEqual(3);
    expect(flashes(series.map((s) => s.body))).toBeLessThanOrEqual(3);
  });

  test.each(CASES)('Reduce flashing holds the light still: %s', (_, ailments, hp) => {
    const [first, ...rest] = levels(ailments, hp, true);
    for (const s of rest) expect(s).toEqual(first);
  });

  test('burn and shock still flicker without the setting', () => {
    for (const ailments of [suffering(3, 0, 0), suffering(0, 0, 3)]) {
      expect(new Set(levels(ailments, 1, false).map((s) => s.light.toFixed(3))).size).toBeGreaterThan(20);
    }
  });
});
