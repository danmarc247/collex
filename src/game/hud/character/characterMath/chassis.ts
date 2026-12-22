/** Chassis Profile names and the character data the screen needs besides equipment. */

import type { InventoryState, WeaponClass } from '../../../../sim/items';
import { xpForLevel } from '../../../../sim/systems/rating';

/** Chassis Profile identifiers used across the HUD (never referred to as "class"). */
export type ChassisProfileId = 'vanguard_breacher' | 'arc_technician' | 'optic_marksman';

export const CHASSIS_PROFILE_LABELS: Record<ChassisProfileId, string> = {
  vanguard_breacher: 'VANGUARD BREACHER',
  arc_technician: 'ARC TECHNICIAN',
  optic_marksman: 'OPTIC MARKSMAN',
};

export function formatChassisProfileLabel(profileId?: ChassisProfileId | string | null): string {
  if (profileId && Object.hasOwn(CHASSIS_PROFILE_LABELS, profileId)) {
    return CHASSIS_PROFILE_LABELS[profileId as ChassisProfileId];
  }
  return CHASSIS_PROFILE_LABELS.vanguard_breacher;
}

/** What the character screen needs besides equipment: copied read-only from the Run and Player traits. */
export interface CharacterInfo {
  level: number;
  xp: number;
  xpNext: number;
  weaponClass: WeaponClass;
  hasWeapon: boolean;
  sovereignCatalysts?: InventoryState['sovereignCatalysts'];
  chassisProfileId?: ChassisProfileId;
}

export const DEFAULT_CHARACTER: CharacterInfo = {
  level: 1,
  xp: 0,
  xpNext: xpForLevel(1),
  weaponClass: 'baton',
  hasWeapon: false,
  chassisProfileId: 'vanguard_breacher',
};
