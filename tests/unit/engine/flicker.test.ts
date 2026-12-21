import { describe, expect, test } from 'vitest';
import { type Flicker, flickerLevel, flickerStruck } from '../../../src/engine/flicker';

const ticks = Array.from({ length: 600 }, (_, t) => t);
const kinds: Flicker[] = ['steady', 'buzz', 'dying', 'strobe', 'pulse'];

describe('flicker', () => {
  test('every kind stays within 0..1 for any light and tick', () => {
    for (const kind of kinds) {
      for (const index of [0, 3, 977]) {
        const levels = ticks.map((t) => flickerLevel(kind, index, t));
        expect(Math.min(...levels)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...levels)).toBeLessThanOrEqual(1);
      }
    }
  });

  test('steady and pulse lights never strike', () => {
    expect(ticks.some((t) => flickerStruck('steady', 1, t) || flickerStruck('pulse', 1, t))).toBe(false);
  });

  test('a strobe strikes once every 8 ticks, at the dark-to-lit edge', () => {
    const struck = ticks.filter((t) => flickerStruck('strobe', 0, t));
    expect(struck.slice(0, 4)).toEqual([0, 8, 16, 24]);
  });

  test('a dying tube strikes, and only when the previous tick was dark', () => {
    const struck = ticks.filter((t) => flickerStruck('dying', 2, t));
    expect(struck.length).toBeGreaterThan(0);
    for (const t of struck) expect(flickerLevel('dying', 2, t - 1)).toBeLessThanOrEqual(0.6);
  });
});
