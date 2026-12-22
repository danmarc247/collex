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

  test('a strobe strikes once every 20 ticks, at the dark-to-lit edge', () => {
    const struck = ticks.filter((t) => flickerStruck('strobe', 0, t));
    expect(struck.slice(0, 4)).toEqual([0, 20, 40, 60]);
  });

  test('a dying tube strikes, and only when the previous tick was dark', () => {
    const struck = ticks.filter((t) => flickerStruck('dying', 2, t));
    expect(struck.length).toBeGreaterThan(0);
    for (const t of struck) expect(flickerLevel('dying', 2, t - 1)).toBeLessThanOrEqual(0.6);
  });
});

test('ballast cues coincide with deterministic dark-to-lit transitions', () => {
  for (const kind of kinds)
    for (let index = 0; index < 200; index++) {
      let previous = flickerLevel(kind, index, -1);
      for (let tick = 0; tick < 3600; tick++) {
        const now = flickerLevel(kind, index, tick);
        const strike = previous <= 0.6 && now > 0.6 && kind !== 'pulse';
        if (now !== flickerLevel(kind, index, tick) || flickerStruck(kind, index, tick) !== strike)
          throw new Error(`${kind} light ${index} at tick ${tick}`);
        previous = now;
      }
    }
});

test.each(kinds)('%s never completes four flashes in a rolling second', (kind) => {
  for (let index = 0; index < 200; index++) {
    let previous = flickerLevel(kind, index, -1);
    let direction = 0;
    const flashes: number[] = [];
    for (let tick = 0; tick < 3600; tick++) {
      const current = flickerLevel(kind, index, tick);
      const delta = current - previous;
      if (Math.abs(delta) >= 0.1 && Math.min(previous, current) < 0.8) {
        const sign = Math.sign(delta);
        if (direction === -sign) {
          flashes.push(tick);
          direction = 0;
          if (flashes.length > 3 && tick - Number(flashes.at(-4)) < 60)
            throw new Error(`light ${index}, flash ticks ${flashes.slice(-4)}`);
        } else direction = sign;
      }
      previous = current;
    }
  }
});
