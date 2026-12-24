import assert from 'node:assert/strict';
import { describe, expect, test } from 'vitest';
import {
  HEX_APOTHEM,
  HEX_DIRS,
  HEX_R,
  hexDistance,
  hexToWorld,
  pushCircleOutOfHex,
  worldToHex,
} from '../../src/sim/core';

describe('Hexagonal coordinate system', () => {
  test('worldToHex(hexToWorld(col, row)) round-trips cleanly across odd and even rows', () => {
    for (let row = 0; row < 20; row++) {
      for (let col = 0; col < 20; col++) {
        const w = hexToWorld(col, row);
        expect(worldToHex(w.x, w.z)).toEqual({ col, row });
        // Points well inside the apothem also map back to the same hex.
        expect(worldToHex(w.x + HEX_APOTHEM * 0.4, w.z - HEX_APOTHEM * 0.3)).toEqual({ col, row });
      }
    }
  });

  test('6-neighbour adjacency is symmetric and every neighbour has hexDistance === 1', () => {
    for (const [col, row] of [
      [5, 4],
      [5, 5],
      [10, 11],
    ] as const) {
      const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
      expect(dirs).toHaveLength(6);
      for (const [dc, dr] of dirs) {
        const nc = col + dc;
        const nr = row + dr;
        expect(hexDistance(col, row, nc, nr)).toBe(1);
        const backDirs = HEX_DIRS[nr & 1] as readonly (readonly [number, number])[];
        assert(
          backDirs.some(([bc, br]) => nc + bc === col && nr + br === row),
          'stepping to a neighbour and back must return to the starting hex',
        );
      }
    }
  });

  test('pushCircleOutOfHex resolves penetration without sticking', () => {
    const center = hexToWorld(5, 5);
    const radius = 0.34;
    // Place circle overlapping the east face of the hex.
    const pos = { x: center.x + HEX_APOTHEM + radius * 0.4, z: center.z };
    const hit = pushCircleOutOfHex(pos, center.x, center.z, radius);
    assert(hit, 'a circle overlapping a hex edge must be reported as a hit');
    expect(pos.x).toBeGreaterThanOrEqual(center.x + HEX_APOTHEM + radius - 1e-4);
    // Second pass should report no further overlap.
    assert(
      !pushCircleOutOfHex(pos, center.x, center.z, radius),
      'should not hold: pushCircleOutOfHex(pos, center.x, center.z, radius)',
    );
    // Circle well outside the hex circumradius is untouched.
    const far = { x: center.x + HEX_R + radius + 0.5, z: center.z };
    assert(
      !pushCircleOutOfHex(far, center.x, center.z, radius),
      'should not hold: pushCircleOutOfHex(far, center.x, center.z, radius)',
    );
  });
});
