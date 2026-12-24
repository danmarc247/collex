/** Where the rack and the pad stand, their colours and the slot grid. */

import { WEAPON_CLASSES } from '../../../../sim/items';
import { MAX_RACK_CALIBRATION } from '../../../../sim/items/weaponRack';
import { INSPECTION_PAD_RADIUS, INSPECTION_PAD_SPOT } from '../../../contracts/inspectionPad';
import type { HubRackPosition } from './types';

/** Dr. Maren Solis's Outpost-04 station (`gaffer` / optics bay) coordinates in `projection_sanctuary`. */
export const SOLIS_STATION_POSITION: HubRackPosition = Object.freeze({ x: 23.5, y: 0, z: 32.5 });

/** Industrial weapon rack placement on walkable floor beside Dr. Maren Solis's bench. */
export const HUB_WEAPON_RACK_POSITION: HubRackPosition = Object.freeze({ x: 21.15, y: 0, z: 32.35 });
export const HUB_WEAPON_RACK_ROTATION_Y = 0.22;

/** Glowing floor Rig Inspection Pad coordinates adjacent to Dr. Maren Solis and the weapon rack. */
export const RIG_INSPECTION_PAD_POSITION: HubRackPosition = Object.freeze({ ...INSPECTION_PAD_SPOT, y: 0 });
export const RIG_INSPECTION_PAD_RADIUS = INSPECTION_PAD_RADIUS;
export const RIG_INSPECTION_PAD_PROXIMITY_RADIUS = 2.1;

export const CALIBRATION_PIPS_PER_SLOT = MAX_RACK_CALIBRATION;

export const HUB_WEAPON_COLORS = {
  steelFrame: 0x262b33,
  darkSteel: 0x161a20,
  rubber: 0x101216,
  unlockedTitanium: 0x8692a2,
  lockedSilhouette: 0x171b22,
  cyan: 0x18e0d0,
  sodium: 0xffb347,
  dimLocked: 0x0b1218,
} as const;

export const SLOT_SPACING = 0.44;
export const SLOT_COUNT = WEAPON_CLASSES.length;
export const TOTAL_PIPS = SLOT_COUNT * CALIBRATION_PIPS_PER_SLOT;
