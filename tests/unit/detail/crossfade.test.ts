import { lodDither } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import {
  arriving,
  bandProgress,
  crossfadeMask,
  leaving,
  STEPS,
  shows,
  threshold,
} from '../../../src/game/view/detail/crossfade';

const SIDE = 96;

/** Share of a square of pixels that `state` draws. */
function drawn(state: number): number {
  let n = 0;
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) if (shows(state, x + 0.5, y + 0.5)) n++;
  return n / (SIDE * SIDE);
}

describe('crossfade of two detail levels', () => {
  // Scenario: Standing in the band
  test('at every step of the band each pixel comes from exactly one level', () => {
    for (let k = 0; k <= STEPS; k++) {
      const p = k / STEPS;
      for (let y = 0; y < 32; y++)
        for (let x = 0; x < 32; x++) {
          const both =
            Number(shows(arriving(p), x + 0.5, y + 0.5)) + Number(shows(leaving(p), x + 0.5, y + 0.5));
          expect(both, `step ${k}, pixel ${x},${y}`).toBe(1);
        }
    }
  });

  test('the values survive a 32 bit texture without leaving a gap between both masks', () => {
    for (let k = 0; k <= STEPS; k++) {
      const p = bandProgress(10 + (k / STEPS) * 7.3, 10, 17.3);
      expect(Math.fround(Math.fround(leaving(p)) + 1)).toBe(Math.fround(arriving(p)));
    }
  });

  test('the share of the new level grows evenly and never goes back', () => {
    let before = 0;
    for (let k = 0; k <= 20; k++) {
      const share = drawn(arriving(k / 20));
      expect(share).toBeGreaterThanOrEqual(before);
      expect(Math.abs(share - k / 20)).toBeLessThan(0.02);
      before = share;
    }
  });

  test('outside the band one level is drawn whole and the other not at all', () => {
    expect(bandProgress(3, 10, 12)).toBe(0);
    expect(bandProgress(12, 10, 12)).toBe(1);
    expect(bandProgress(400, 10, 12)).toBe(1);
    expect(drawn(leaving(0))).toBe(1);
    expect(drawn(arriving(0))).toBe(0);
    expect(drawn(leaving(1))).toBe(0);
    expect(drawn(arriving(1))).toBe(1);
  });

  test('a reveal on top of a crossfade hides pixels, but never doubles one', () => {
    for (const p of [0.2, 0.5, 0.8])
      for (const reveal of [0.1, 0.5, 0.9])
        for (let i = 0; i < 2000; i++) {
          const [x, y] = [(i % 50) + 0.5, Math.floor(i / 50) + 0.5];
          const open = shows(reveal, x, y);
          const both = [arriving(p), leaving(p)].filter((s) => open && shows(s, x, y)).length;
          expect(both).toBe(open ? 1 : 0);
        }
  });

  test('the threshold hangs on the pixel alone', () => {
    expect(threshold(12.5, 40.5)).toBe(threshold(12.5, 40.5));
    for (let i = 0; i < 500; i++) {
      const t = threshold(i + 0.5, (i * 7) % 90);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThan(1);
    }
  });

  test('the mask is the one of three.js with a value of its own', () => {
    const state = new THREE.UniformNode(1);
    const mask = crossfadeMask(state as unknown as THREE.Node<'float'>);
    expect(mask).toBeTruthy();
    expect(mask).not.toBe(lodDither());
  });
});
