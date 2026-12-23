/**
 * Pure simulation state, Zod persistence schema, and calibration pulse events
 * for the Outpost-04 Physical Weapon Rack (`hub-act1-gear-foundry-and-rig-inspection`).
 *
 * Tracks unlock flags and calibration levels (`0..15`) across all five Sector 01
 * weapon classes (`halberd`, `baton`, `shotgun`, `rifle`, `proptool`).
 * Zero Three.js, zero DOM, zero non-deterministic RNG, zero wall-clock timers.
 */

import { z } from 'zod';
import { MAX_CALIBRATION } from './tuning';
import { WEAPON_CLASSES, type WeaponClass } from './types';

export const MIN_RACK_CALIBRATION = 0;
export const MAX_RACK_CALIBRATION = MAX_CALIBRATION;
export type WeaponRackUnlocks = Readonly<Record<WeaponClass, boolean>>;
export type WeaponRackCalibrations = Readonly<Record<WeaponClass, number>>;

export interface WeaponRackState {
  readonly unlocked: WeaponRackUnlocks;
  readonly calibration: WeaponRackCalibrations;
}

export interface WeaponUnlockEvent {
  readonly type: 'weaponUnlock';
  readonly weaponClass: WeaponClass;
  readonly newlyUnlocked: boolean;
  readonly tick: number;
}

export interface CalibrationPulseEvent {
  readonly type: 'calibrationPulse';
  readonly weaponClass: WeaponClass;
  readonly previousLevel: number;
  readonly newLevel: number;
  readonly delta: number;
  readonly maxCalibration: number;
  readonly atMax: boolean;
  readonly tick: number;
}

export const WeaponClassSchema = z.enum(WEAPON_CLASSES);

export const CalibrationLevelSchema = z.number().int().min(MIN_RACK_CALIBRATION).max(MAX_RACK_CALIBRATION);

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

export const CalibrationPulseSchema = z
  .object({
    type: z.literal('calibrationPulse'),
    weaponClass: WeaponClassSchema,
    previousLevel: CalibrationLevelSchema,
    newLevel: CalibrationLevelSchema,
    delta: z.number().int().min(1).max(MAX_RACK_CALIBRATION),
    maxCalibration: z.literal(MAX_RACK_CALIBRATION),
    atMax: z.boolean(),
    tick: z.number().int().min(0),
  })
  .refine((pulse) => pulse.newLevel - pulse.previousLevel === pulse.delta, {
    message: 'delta must equal newLevel - previousLevel',
  })
  .refine((pulse) => pulse.atMax === (pulse.newLevel === MAX_RACK_CALIBRATION), {
    message: 'atMax must match newLevel === MAX_RACK_CALIBRATION',
  });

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

/** Builds a validated calibration pulse event payload for `0..15` upgrades. */
export function createCalibrationPulse(
  weaponClass: WeaponClass,
  previousLevel: number,
  newLevel: number,
  tick = 0,
): CalibrationPulseEvent {
  return CalibrationPulseSchema.parse({
    type: 'calibrationPulse',
    weaponClass,
    previousLevel,
    newLevel,
    delta: newLevel - previousLevel,
    maxCalibration: MAX_RACK_CALIBRATION,
    atMax: newLevel === MAX_RACK_CALIBRATION,
    tick,
  });
}

export interface UnlockWeaponResult {
  readonly state: WeaponRackState;
  readonly event: WeaponUnlockEvent;
  readonly changed: boolean;
}

/** Marks a Sector 01 weapon class as unlocked in pure sim state (idempotent). */
export function unlockWeaponClass(
  state: WeaponRackState,
  weaponClass: WeaponClass,
  tick = 0,
): UnlockWeaponResult {
  const alreadyUnlocked = state.unlocked[weaponClass];
  if (alreadyUnlocked) {
    return {
      state,
      event: {
        type: 'weaponUnlock',
        weaponClass,
        newlyUnlocked: false,
        tick,
      },
      changed: false,
    };
  }
  const next: WeaponRackState = {
    unlocked: {
      ...state.unlocked,
      [weaponClass]: true,
    },
    calibration: { ...state.calibration },
  };
  return {
    state: next,
    event: {
      type: 'weaponUnlock',
      weaponClass,
      newlyUnlocked: true,
      tick,
    },
    changed: true,
  };
}

export type CalibrationRejectReason = 'locked' | 'at_max' | 'invalid_steps';

export interface CalibrateWeaponOptions {
  readonly tick?: number;
  readonly requireUnlocked?: boolean;
}

export interface CalibrateWeaponResult {
  readonly state: WeaponRackState;
  readonly pulse: CalibrationPulseEvent | null;
  readonly upgraded: boolean;
  readonly reason?: CalibrationRejectReason;
}

/**
 * Deterministically increments a weapon class calibration level, clamped to `[0, 15]`,
 * emitting a `CalibrationPulseEvent` payload when upgraded.
 */
export function calibrateWeaponClass(
  state: WeaponRackState,
  weaponClass: WeaponClass,
  steps = 1,
  options: CalibrateWeaponOptions = {},
): CalibrateWeaponResult {
  const tick = options.tick ?? 0;
  if (!Number.isInteger(steps) || steps <= 0) {
    return {
      state,
      pulse: null,
      upgraded: false,
      reason: 'invalid_steps',
    };
  }
  if (options.requireUnlocked && !state.unlocked[weaponClass]) {
    return {
      state,
      pulse: null,
      upgraded: false,
      reason: 'locked',
    };
  }

  const previousLevel = state.calibration[weaponClass];
  if (previousLevel >= MAX_RACK_CALIBRATION) {
    return {
      state,
      pulse: null,
      upgraded: false,
      reason: 'at_max',
    };
  }

  const newLevel = Math.min(MAX_RACK_CALIBRATION, previousLevel + steps);
  const pulse = createCalibrationPulse(weaponClass, previousLevel, newLevel, tick);
  const next: WeaponRackState = {
    unlocked: { ...state.unlocked },
    calibration: {
      ...state.calibration,
      [weaponClass]: newLevel,
    },
  };
  return {
    state: next,
    pulse,
    upgraded: true,
  };
}
