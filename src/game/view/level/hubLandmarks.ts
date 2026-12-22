/**
 * Outpost-04 (`projection_sanctuary`) Spatial Landmarks, Conduit Wayfinding,
 * Overhead Station Lightboxes, Watertight Ceiling Baffles, Atmospheric Micro-Details,
 * and Central Rotunda Sector 01 Tactical Hologram Diorama.
 *
 * Pure view-layer rig (`three/webgpu` + TSL only):
 *  - Radiates color-coded floor conduit strips from central rotunda `(23.5, 17.5)`
 *    toward Merchant, Gaffer, Supervisor, Proving Bay, and Warp Gate wings.
 *  - Renders instanced stenciled zone markers, overhead industrial lightboxes
 *    synchronized with `flicker.ts`, and watertight black ceiling baffles over walls/voids.
 *  - Drives the central rotunda Sector 01 Tactical Hologram Diorama with 3 canonical
 *    Sector 1 Zone nodes (`Corroded Noir`, `Subdeck Media`, `Cyanotype Vault`,
 *    `wingsCleared` 0..3) and a Boss threat core indicator (`bossDefeated`), with zero
 *    per-frame allocations in `syncDiorama()`.
 *
 * The parts are in `hubLandmarks/`; this file keeps the import path and the exports.
 */

export { cellToWorld } from './hubLandmarks/cells';
export { createHubLandmarksRig } from './hubLandmarks/outpost1/rig';
export {
  HUB_CONDUIT_COLORS,
  HUB_CONDUIT_EMISSIVE_INTENSITY,
  HUB_DIORAMA_WORLD_OFFSET,
  HUB_MIN_SURFACE_ROUGHNESS,
  HUB_ROTUNDA_CELL,
  HUB_SPAWN_SIGHTLINE_CLEARANCE_M,
  HUB_WING_SPECS,
  type HubConduitWingId,
  type HubWingSpec,
  MAX_HUB_LANDMARKS_DRAW_CALLS,
  SECTOR_01_DIORAMA_ZONES,
  SECTOR_01_WING_COUNT,
  SECTOR_01_ZONE_COUNT,
  type Sector01DioramaZoneId,
  type Sector01DioramaZoneSpec,
} from './hubLandmarks/outpost1.data';
export { createFoundryHubLandmarksRig } from './hubLandmarks/outpost2/rig';
export {
  SECTOR_02_DIORAMA_ZONES,
  SECTOR_02_ZONE_COUNT,
  type Sector02DioramaZoneId,
  type Sector02DioramaZoneSpec,
} from './hubLandmarks/outpost2.data';
export type { FoundryHubLandmarksRig, HubLandmarksRig } from './hubLandmarks/types';
