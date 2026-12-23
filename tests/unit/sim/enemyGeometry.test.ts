/** The angle and distance helpers that Sectors III to V share. Before, each Sector had its own copy (Collex-00l6). */
import { describe, expect, test } from 'vitest';
import { DEG, normalizeAngleRad, pointToSegmentDistance, TAU } from '../../../src/sim/enemies/geometry';

describe('normalizeAngleRad', () => {
  test.each([
    [0, 0],
    [90, 90],
    [180, -180],
    [-180, -180],
    [270, -90],
    [-270, 90],
    [725, 5],
    [-725, -5],
  ])('%i degrees become %i', (from, to) => {
    expect(normalizeAngleRad(from * DEG) / DEG).toBeCloseTo(to, 9);
  });

  test('never leaves half a turn to either side', () => {
    for (let a = -5 * TAU; a <= 5 * TAU; a += 0.37) {
      const wrapped = normalizeAngleRad(a);
      expect(Math.abs(wrapped)).toBeLessThanOrEqual(Math.PI);
      expect(Math.cos(wrapped - a)).toBeCloseTo(1, 9);
    }
  });
});

describe('pointToSegmentDistance', () => {
  test.each([
    ['beside the line', [5, 3, 0, 0, 10, 0], 3],
    ['on the line', [4, 0, 0, 0, 10, 0], 0],
    ['before the start', [-3, 4, 0, 0, 10, 0], 5],
    ['behind the end', [13, -4, 0, 0, 10, 0], 5],
    ['a line without length', [3, 4, 0, 0, 0, 0], 5],
    ['a line shorter than 0.03 mm counts as a point', [3, 4, 0, 0, 0.00003, 0], 5],
  ] as const)('%s', (_name, [px, py, ax, ay, bx, by], distance) => {
    expect(pointToSegmentDistance(px, py, ax, ay, bx, by)).toBe(distance);
  });
});
