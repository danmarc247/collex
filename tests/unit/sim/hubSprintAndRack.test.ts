import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { WEAPON_CLASSES } from '../../../src/sim/items/types';
import {
  CalibrationPulseSchema,
  calibrateWeaponClass,
  createCalibrationPulse,
  createWeaponRackState,
  MAX_RACK_CALIBRATION,
  MIN_RACK_CALIBRATION,
  unlockWeaponClass,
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

describe('Physical Weapon Rack Unlock & Calibration Tracker (src/sim/items/weaponRack.ts)', () => {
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

  it('unlocks weapon classes idempotently without mutating prior state', () => {
    const initial = createWeaponRackState();
    const first = unlockWeaponClass(initial, 'halberd', 120);
    expect(first.changed).toBe(true);
    expect(first.event).toEqual({
      type: 'weaponUnlock',
      weaponClass: 'halberd',
      newlyUnlocked: true,
      tick: 120,
    });
    expect(first.state.unlocked.halberd).toBe(true);
    expect(initial.unlocked.halberd).toBe(false);

    // Second unlock of the same weapon class is idempotent
    const duplicate = unlockWeaponClass(first.state, 'halberd', 125);
    expect(duplicate.changed).toBe(false);
    expect(duplicate.event).toEqual({
      type: 'weaponUnlock',
      weaponClass: 'halberd',
      newlyUnlocked: false,
      tick: 125,
    });
    expect(Object.values(duplicate.state.unlocked).filter(Boolean)).toHaveLength(1);
  });

  it('calibrates weapons deterministically in [0, 15] and emits validated CalibrationPulseEvent payloads', () => {
    let state = createWeaponRackState({ unlocked: { rifle: true } });

    // Gate on unlock when requireUnlocked is enabled
    const lockedAttempt = calibrateWeaponClass(state, 'proptool', 1, { requireUnlocked: true });
    expect(lockedAttempt.upgraded).toBe(false);
    expect(lockedAttempt.pulse).toBeNull();
    expect(lockedAttempt.reason).toBe('locked');

    // Step-by-step upgrade up to 15
    for (let step = 1; step <= 13; step++) {
      const res = calibrateWeaponClass(state, 'rifle', 1, { tick: step * 10, requireUnlocked: true });
      expect(res.upgraded).toBe(true);
      expect(res.pulse).not.toBeNull();
      const parsedPulse = CalibrationPulseSchema.parse(res.pulse);
      expect(parsedPulse).toEqual({
        type: 'calibrationPulse',
        weaponClass: 'rifle',
        previousLevel: step - 1,
        newLevel: step,
        delta: 1,
        maxCalibration: 15,
        atMax: false,
        tick: step * 10,
      });
      state = res.state;
    }
    expect(state.calibration.rifle).toBe(13);

    // Multi-step upgrade clamps cleanly at 15 and sets atMax: true
    const capped = calibrateWeaponClass(state, 'rifle', 5, { tick: 200 });
    expect(capped.upgraded).toBe(true);
    expect(capped.state.calibration.rifle).toBe(15);
    expect(capped.pulse).toEqual({
      type: 'calibrationPulse',
      weaponClass: 'rifle',
      previousLevel: 13,
      newLevel: 15,
      delta: 2,
      maxCalibration: 15,
      atMax: true,
      tick: 200,
    });
    expect(CalibrationPulseSchema.safeParse(capped.pulse).success).toBe(true);

    // Further calibration at cap rejects with 'at_max'
    const overCap = calibrateWeaponClass(capped.state, 'rifle', 1, { tick: 210 });
    expect(overCap.upgraded).toBe(false);
    expect(overCap.pulse).toBeNull();
    expect(overCap.reason).toBe('at_max');

    // Invalid steps reject cleanly
    const badSteps = calibrateWeaponClass(state, 'rifle', 0);
    expect(badSteps.upgraded).toBe(false);
    expect(badSteps.reason).toBe('invalid_steps');

    // Direct pulse builder rejects out-of-range levels
    expect(() => createCalibrationPulse('baton', 15, 16, 1)).toThrow();
    expect(createCalibrationPulse('baton', 0, 3, 42)).toEqual({
      type: 'calibrationPulse',
      weaponClass: 'baton',
      previousLevel: 0,
      newLevel: 3,
      delta: 3,
      maxCalibration: 15,
      atMax: false,
      tick: 42,
    });

    // Plain JSON round-trip
    expect(WeaponRackSchema.parse(JSON.parse(JSON.stringify(capped.state)))).toEqual(capped.state);
  });
});
