/** The light K-04 carries keeps to the limits of the photosensitive-safety spec. */
import { describe, expect, test } from 'vitest';
import { computePlayerGlowState } from '../../../src/game/view/actors/playerGlow';
import type { AilmentsSnapshot } from '../../../src/sim/systems/ailments';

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

/**
 * Most opposite brightness changes within 60 ticks: each at least 10 % of the brightest level, with the darker
 * end below 80 %. Two of them make one flash.
 */
function mostSwings(series: readonly number[]): number {
  const full = Math.max(...series);
  const at: number[] = [];
  let low = series[0] ?? 0;
  let high = low;
  let direction = 0;
  series.forEach((v, t) => {
    low = Math.min(low, v);
    high = Math.max(high, v);
    const fell = direction >= 0 && high - v >= full * 0.1 && v < full * 0.8;
    const rose = !fell && direction <= 0 && v - low >= full * 0.1 && low < full * 0.8;
    if (fell || rose) {
      at.push(t);
      direction = fell ? -1 : 1;
      low = v;
      high = v;
    } else if (direction > 0) low = v;
    else if (direction < 0) high = v;
  });
  return Math.max(0, ...at.map((from) => at.filter((t) => t >= from && t < from + 60).length));
}

describe("the hero's light", () => {
  test('the counter sees the swings of a strobe', () => {
    expect(mostSwings(Array.from({ length: 120 }, (_, t) => (t % 10 < 5 ? 1 : 0.3)))).toBeGreaterThan(10);
  });

  test.each(CASES)('Every flicker kind: %s flashes at most 3 times a second', (_, ailments, hp) => {
    const series = levels(ailments, hp, false);
    expect(mostSwings(series.map((s) => s.light))).toBeLessThanOrEqual(6);
    expect(mostSwings(series.map((s) => s.body))).toBeLessThanOrEqual(6);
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
