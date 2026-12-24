/**
 * Saved state of the Outpost-04 weapon rack: which of the five weapon classes are unlocked and their
 * calibration levels (`0..15`). The rack in the world shows the player's items; this only keeps saves readable.
 */

import { z } from 'zod';
import { MAX_CALIBRATION } from './tuning';
import type { WeaponClass } from './types';

export const MIN_RACK_CALIBRATION = 0;
export const MAX_RACK_CALIBRATION = MAX_CALIBRATION;
export type WeaponRackUnlocks = Readonly<Record<WeaponClass, boolean>>;
export type WeaponRackCalibrations = Readonly<Record<WeaponClass, number>>;

export interface WeaponRackState {
  readonly unlocked: WeaponRackUnlocks;
  readonly calibration: WeaponRackCalibrations;
}

const CalibrationLevelSchema = z.number().int().min(MIN_RACK_CALIBRATION).max(MAX_RACK_CALIBRATION);

const WeaponUnlockMapSchema = z
  .object({
    halberd: z.boolean().default(false),
    baton: z.boolean().default(false),
    shotgun: z.boolean().default(false),
    rifle: z.boolean().default(false),
    proptool: z.boolean().default(false),
  })
  .prefault({});

const WeaponCalibrationMapSchema = z
  .object({
    halberd: CalibrationLevelSchema.default(0),
    baton: CalibrationLevelSchema.default(0),
    shotgun: CalibrationLevelSchema.default(0),
    rifle: CalibrationLevelSchema.default(0),
    proptool: CalibrationLevelSchema.default(0),
  })
  .prefault({});

/**
 * Zod schema for the Hub Weapon Rack state with backward-compatible defaults.
 * Missing `weaponRack`, missing `unlocked`/`calibration`, or missing individual
 * weapon class keys default cleanly to `false` / `0`.
 */
export const WeaponRackSchema = z
  .object({
    unlocked: WeaponUnlockMapSchema,
    calibration: WeaponCalibrationMapSchema,
  })
  .prefault({});

export interface CreateWeaponRackInput {
  readonly unlocked?: Partial<Record<WeaponClass, boolean>>;
  readonly calibration?: Partial<Record<WeaponClass, number>>;
}

/** Creates a validated default `WeaponRackState` with optional partial overrides. */
export function createWeaponRackState(initial: CreateWeaponRackInput = {}): WeaponRackState {
  return WeaponRackSchema.parse({
    unlocked: initial.unlocked ?? {},
    calibration: initial.calibration ?? {},
  });
}
