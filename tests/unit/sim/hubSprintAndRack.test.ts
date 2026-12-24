import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { WEAPON_CLASSES } from '../../../src/sim/items/types';
import {
  createWeaponRackState,
  MAX_RACK_CALIBRATION,
  MIN_RACK_CALIBRATION,
  WeaponRackSchema,
} from '../../../src/sim/items/weaponRack';

describe('Pure sim constraints for weaponRack', () => {
  it('contains zero Three.js, DOM, Math.random, or Date.now references', () => {
    const files = [resolve(process.cwd(), 'src/sim/items/weaponRack.ts')];
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      expect(src).not.toMatch(/from\s+['"]three/);
      expect(src).not.toMatch(/\b(window|document|HTMLElement)\b/);
      expect(src).not.toMatch(/Math\.random\s*\(/);
      expect(src).not.toMatch(/Date\.now\s*\(/);
    }
  });
});

describe('Saved weapon rack state (src/sim/items/weaponRack.ts)', () => {
  it('tracks all 5 Sector 01 weapon classes with clean defaults', () => {
    expect(WEAPON_CLASSES).toEqual(['halberd', 'baton', 'shotgun', 'rifle', 'proptool']);
    expect(MIN_RACK_CALIBRATION).toBe(0);
    expect(MAX_RACK_CALIBRATION).toBe(15);

    const state = createWeaponRackState();
    for (const weaponClass of WEAPON_CLASSES) {
      expect(state.unlocked[weaponClass]).toBe(false);
      expect(state.calibration[weaponClass]).toBe(0);
    }
  });

  it('validates via WeaponRackSchema with backward-compatible defaults and rejects out-of-range calibration', () => {
    // Missing object / empty object defaults all 5 weapons cleanly
    expect(WeaponRackSchema.parse(undefined)).toEqual(createWeaponRackState());
    expect(WeaponRackSchema.parse({})).toEqual(createWeaponRackState());

    // Partial legacy save missing newer weapon classes (e.g. proptool) or calibration map
    const partial = WeaponRackSchema.parse({
      unlocked: { halberd: true, shotgun: true },
      calibration: { halberd: 4 },
    });
    expect(partial).toEqual({
      unlocked: {
        halberd: true,
        baton: false,
        shotgun: true,
        rifle: false,
        proptool: false,
      },
      calibration: {
        halberd: 4,
        baton: 0,
        shotgun: 0,
        rifle: 0,
        proptool: 0,
      },
    });

    // Out-of-range or non-integer calibration values fail validation
    expect(WeaponRackSchema.safeParse({ calibration: { halberd: 16 } }).success).toBe(false);
    expect(WeaponRackSchema.safeParse({ calibration: { baton: -1 } }).success).toBe(false);
    expect(WeaponRackSchema.safeParse({ calibration: { rifle: 2.5 } }).success).toBe(false);
  });
});
