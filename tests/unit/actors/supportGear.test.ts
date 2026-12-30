/** The caller's stack of slats opens while it calls. Change: openspec/changes/asset-renewal. */
import { describe, expect, test } from 'vitest';
import { GILLS, gillWidth } from '../../../src/game/view/actors/supportGear';

describe('Slats of the caller', () => {
  test('stay shut without a call, open during it and are shut again when the others arrive', () => {
    expect(gillWidth(null)).toBe(GILLS.shut);
    expect(gillWidth(0)).toBe(GILLS.shut);
    expect(gillWidth(1)).toBeCloseTo(GILLS.shut);
    for (const at of [0.3, 0.5, 0.7, 0.9]) {
      expect(gillWidth(at)).toBeGreaterThanOrEqual(GILLS.open - GILLS.tremble);
      expect(gillWidth(at)).toBeLessThanOrEqual(GILLS.open);
    }
  });
});
