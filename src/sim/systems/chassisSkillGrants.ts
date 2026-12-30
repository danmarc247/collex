import type { SkillId } from '../core';
import { AILMENT_COMBO_UNLOCK_LEVEL } from './ailmentCombos/definitions.data';
import {
  CHASSIS_ENDGAME_STAGE_LEVEL,
  CHASSIS_MID_STAGE_LEVEL,
  type ChassisProfileId,
} from './chassisProfiles';

export interface ChassisSkillGrant {
  readonly skillId: SkillId;
  readonly profileId: ChassisProfileId;
  readonly unlockLevel: number;
}

/**
 * Poison, then burn: together they set off Volatile Slag. Every chassis learns both at the level that
 * opens combos, so the first combo needs no drop. Spec: tactical-combat.
 */
export const STARTER_PAIR = ['slurry_trench', 'blood_orbit'] as const satisfies readonly SkillId[];

export const isStarterPairSkill = (id: string): boolean => (STARTER_PAIR as readonly string[]).includes(id);

const starterPair = (profileId: ChassisProfileId): readonly ChassisSkillGrant[] =>
  STARTER_PAIR.map((skillId) =>
    Object.freeze({ skillId, profileId, unlockLevel: AILMENT_COMBO_UNLOCK_LEVEL }),
  );

/** Signature skills of each Chassis Profile by character level, then the pair every chassis shares. */
export const CHASSIS_SKILL_UNLOCKS: Readonly<Record<ChassisProfileId, readonly ChassisSkillGrant[]>> =
  Object.freeze({
    vanguard_breacher: Object.freeze([
      Object.freeze({ skillId: 'pneumatic_breach', profileId: 'vanguard_breacher', unlockLevel: 1 }),
      Object.freeze({
        skillId: 'rebar_sweep',
        profileId: 'vanguard_breacher',
        unlockLevel: CHASSIS_MID_STAGE_LEVEL,
      }),
      Object.freeze({
        skillId: 'rig_overclock',
        profileId: 'vanguard_breacher',
        unlockLevel: CHASSIS_ENDGAME_STAGE_LEVEL,
      }),
      ...starterPair('vanguard_breacher'),
    ]),
    arc_technician: Object.freeze([
      Object.freeze({ skillId: 'arc_discharge', profileId: 'arc_technician', unlockLevel: 1 }),
      Object.freeze({
        skillId: 'hydraulic_surge',
        profileId: 'arc_technician',
        unlockLevel: CHASSIS_MID_STAGE_LEVEL,
      }),
      Object.freeze({
        skillId: 'cryo_vent',
        profileId: 'arc_technician',
        unlockLevel: CHASSIS_ENDGAME_STAGE_LEVEL,
      }),
      ...starterPair('arc_technician'),
    ]),
    optic_marksman: Object.freeze([
      Object.freeze({ skillId: 'telemetry_ping', profileId: 'optic_marksman', unlockLevel: 1 }),
      Object.freeze({
        skillId: 'rail_overwatch',
        profileId: 'optic_marksman',
        unlockLevel: CHASSIS_MID_STAGE_LEVEL,
      }),
      Object.freeze({
        skillId: 'void_shutter',
        profileId: 'optic_marksman',
        unlockLevel: CHASSIS_ENDGAME_STAGE_LEVEL,
      }),
      ...starterPair('optic_marksman'),
    ]),
  });
