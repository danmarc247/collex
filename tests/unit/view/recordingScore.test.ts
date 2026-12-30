/** The recorded apparition: how its pieces move over time, without a graphics card. */
import { describe, expect, test } from 'vitest';
import { type Piece, SCORE, type State, scoreAt } from '../../../src/game/view/recording/score';
import { createRng } from '../../../src/sim/core';

const rng = createRng(5);
const pieces: Piece[] = Array.from({ length: 1500 }, () => ({
  h: rng.next(),
  angle: rng.next() * Math.PI * 2 - Math.PI,
  a: rng.next(),
  b: rng.next(),
  c: rng.next(),
}));
const at = (time: number, calm = false) =>
  pieces.map((p) => ({
    ...scoreAt(time, p, calm, { x: 0, y: 0, z: 0, alpha: 0, smear: 0, light: 0 } as State),
  }));
const mean = (list: readonly State[], of: (s: State) => number) =>
  list.reduce((sum, s) => sum + of(s), 0) / list.length;
const far = (s: State) => Math.hypot(s.x, s.y, s.z);

describe('The recording', () => {
  test('is nothing at first, stands in the middle and is nothing at the end', () => {
    expect(at(0).every((s) => s.alpha === 0)).toBe(true);
    expect(mean(at(3), (s) => s.alpha)).toBeGreaterThan(0.85);
    expect(mean(at(3), far)).toBeLessThan(0.02);
    expect(at(SCORE.end).every((s) => s.alpha < 0.004)).toBe(true);
  });

  test('gathers from the feet up and loses the head last', () => {
    const share = (time: number, low: number, high: number) =>
      mean(
        at(time).filter((_, i) => (pieces[i]?.h ?? 0) >= low && (pieces[i]?.h ?? 0) < high),
        (s) => s.alpha,
      );
    expect(share(1, 0, 0.3)).toBeGreaterThan(share(1, 0.7, 1) + 0.3);
    expect(share(10, 0.7, 1)).toBeGreaterThan(share(10, 0, 0.3) + 0.2);
  });

  test('loses parts while it stands: more is missing after each second', () => {
    const solid = [3, 5, 7, 8].map((t) => mean(at(t), (s) => s.alpha));
    for (let i = 1; i < solid.length; i++) expect(solid[i]).toBeLessThan(solid[i - 1] as number);
    expect(solid.at(-1)).toBeGreaterThan(0.6);
  });

  test('with reduced motion nothing leaves its place: it comes up, stands and goes', () => {
    for (let t = 0; t <= SCORE.end; t += 0.1)
      for (const s of at(t, true)) expect([s.x, s.y, s.z, s.smear]).toEqual([0, 0, 0, 0]);
    expect(mean(at(5, true), (s) => s.alpha)).toBe(1);
    expect(mean(at(SCORE.end, true), (s) => s.alpha)).toBe(0);
  });

  test('its light never flashes: no step of the whole brightness between two frames', () => {
    const light = (t: number, calm: boolean) => mean(at(t, calm), (s) => s.alpha * s.light);
    for (const calm of [false, true])
      for (let t = 0; t < SCORE.end; t += 1 / 60)
        expect(Math.abs(light(t + 1 / 60, calm) - light(t, calm))).toBeLessThan(0.03);
  });
});
