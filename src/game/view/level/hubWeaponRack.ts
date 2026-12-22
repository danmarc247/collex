/**
 * Physical Outpost-04 Hub Weapon Rack & Rig Inspection Pad (`projection_sanctuary`).
 *
 * Renders an industrial steel weapon rack beside Dr. Maren Solis's optics workbench displaying
 * all 5 Sector 01 hard sci-fi weapon silhouettes (`halberd`, `baton`, `shotgun`, `rifle`,
 * `proptool`), instanced bay status headers, and a 75-instance (`5 × 15`) calibration pip
 * matrix driven by TSL node shaders (`three/webgpu` + `three/tsl`).
 *
 * Adjacent to Solis, renders the glowing floor Rig Inspection Pad with TSL concentric
 * reticle rings and proximity/active highlight when Unit K-04 steps onto the pad.
 *
 * Pure view-layer projection: reads `WeaponRackState` strictly read-only, allocates zero objects
 * per frame in `sync()`, and is compatible with both WebGPU and `?forceWebGL=1` (WebGL 2).
 *
 * The parts are in `hubWeaponRack/`; this file keeps the import path and the exports.
 */

export {
  CALIBRATION_PIPS_PER_SLOT,
  HUB_WEAPON_COLORS,
  HUB_WEAPON_RACK_POSITION,
  HUB_WEAPON_RACK_ROTATION_Y,
  HUB_WEAPON_SLOT_ORDER,
  RIG_INSPECTION_PAD_POSITION,
  RIG_INSPECTION_PAD_PROXIMITY_RADIUS,
  RIG_INSPECTION_PAD_RADIUS,
  SOLIS_STATION_POSITION,
} from './hubWeaponRack/layout.data';
export { createHubWeaponRackRig } from './hubWeaponRack/rig';
export type {
  HubRackPosition,
  HubWeaponRackRig,
  PlayerPosLike,
  WeaponRackSlotRig,
} from './hubWeaponRack/types';
