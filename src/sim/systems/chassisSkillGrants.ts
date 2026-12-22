import {
  CHASSIS_ENDGAME_STAGE_LEVEL,
  CHASSIS_MID_STAGE_LEVEL,
  type ChassisProfileId,
} from './chassisProfiles';
import type { SkillId } from './skillIds';

export interface ChassisSkillGrant {
  readonly skillId: SkillId;
  readonly profileId: ChassisProfileId;
  readonly unlockLevel: number;
}

/** Signature active skills unlocked by character level per Chassis Profile. */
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
    ]),
  });
