import { describe, expect, test } from 'vitest';
import { type Flicker, flickerLevel, flickerStruck } from '../../../src/engine/flicker';

const ticks = Array.from({ length: 600 }, (_, t) => t);
const kinds: Flicker[] = ['steady', 'buzz', 'dying', 'strobe', 'pulse'];

/**
 * Ticks at which a series completes an opposite brightness change of at least 10 % whose darker end is
 * below 80 %. Two of them make one flash.
 */
function transitions(levels: readonly number[]): number[] {
  const out: number[] = [];
  let low = levels[0] ?? 0;
  let high = low;
  let direction = 0;
  levels.forEach((v, t) => {
    low = Math.min(low, v);
    high = Math.max(high, v);
    if (direction >= 0 && high - v >= 0.1 && v < 0.8) {
      out.push(t);
      direction = -1;
      low = v;
      high = v;
    } else if (direction <= 0 && v - low >= 0.1 && low < 0.8) {
      out.push(t);
      direction = 1;
      low = v;
      high = v;
    } else if (direction > 0) low = v;
    else if (direction < 0) high = v;
  });
  return out;
}

describe('flicker limit', () => {
  test('the counter sees 4 flashes in a second of the old 8-tick strobe and none above 80 %', () => {
    const old = ticks.map((t) => (Math.floor(t / 4) % 2 === 0 ? 1 : 0.02));
    expect(transitions(old).filter((t) => t <= 60).length).toBeGreaterThan(8);
    expect(transitions(ticks.map((t) => (t % 2 ? 1 : 0.82)))).toEqual([]);
  });

  test('Every flicker kind: no 60 ticks hold more than 3 flashes, lights 0 to 199 over 3,600 ticks', () => {
    for (const kind of kinds) {
      let most = 0;
      for (let index = 0; index < 200; index++) {
        const at = transitions(Array.from({ length: 3600 }, (_, t) => flickerLevel(kind, index, t)));
        for (let i = 0, from = 0; i < at.length; i++) {
          while ((at[i] as number) - (at[from] as number) > 60) from++;
          most = Math.max(most, i - from + 1);
        }
      }
      expect(most, kind).toBeLessThanOrEqual(6);
    }
  });

  test('Still deterministic: the same tick gives the same level, and a strike is the lit edge of the light', () => {
    for (const kind of kinds)
      for (const t of ticks) {
        expect(flickerLevel(kind, 5, t)).toBe(flickerLevel(kind, 5, t));
        const edge = flickerLevel(kind, 5, t) > 0.6 && flickerLevel(kind, 5, t - 1) <= 0.6;
        if (kind !== 'pulse') expect(flickerStruck(kind, 5, t)).toBe(edge);
      }
  });

  test('buzz still dips, dying still drops out and goes dark', () => {
    const long = Array.from({ length: 3600 }, (_, t) => t);
    expect(long.filter((t) => flickerLevel('buzz', 3, t) === 0.45).length).toBeGreaterThan(30);
    expect(long.some((t) => flickerLevel('dying', 3, t) === 0.1)).toBe(true);
    expect(long.some((t) => flickerLevel('dying', 3, t) === 0.04)).toBe(true);
  });
});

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

  test('a strobe strikes once every 24 ticks, at the dark-to-lit edge', () => {
    const struck = ticks.filter((t) => flickerStruck('strobe', 0, t));
    expect(struck.slice(0, 4)).toEqual([0, 24, 48, 72]);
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
