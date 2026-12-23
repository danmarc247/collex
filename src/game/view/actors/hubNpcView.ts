/**
 * Outpost-04 (`projection_sanctuary`) Living NPC & Debrief Beacon 3D View
 * (`src/game/view/actors/hubNpcView.ts`).
 *
 * Pre-allocates distinct hard sci-fi operator silhouettes for the Named Hub Triad
 * (`pell`, `solis`, `kroll`) and up to 4 bystanders in 3 looks (`sump_sweeper`,
 * `offshift_runner`, `crate_courier`), backed by shared cached merged `BufferGeometry`
 * and `MeshStandardNodeMaterial` instances (`three/webgpu` + `three/tsl` +
 * `three/addons/utils/BufferGeometryUtils.js`, `?forceWebGL=1` safe).
 *
 * Draw-call budget:
 *  - Each ambient NPC renders in 2 meshes (1 merged opaque silhouette with `castShadow = true`,
 *    1 merged emissive accent with `castShadow = false`) -> 3 total draw calls incl. shadow pass.
 *  - Each triad NPC adds 1 merged `!` debrief beacon (`castShadow = false`) -> <= 4 total draw calls.
 *
 * Projects the `Npc` trait of the simulation and `DebriefBeaconsSnapshot` state into:
 *  - Smooth position and shortest-arc facing orientation per NPC
 *  - Walking, idle breathing, bracing and cowering
 *  - Diegetic pulsing overhead `!` beacon diamonds above `pell` / `solis` / `kroll`
 *    whenever `debriefsSnap` reports unread operator debrief dialogue
 *
 * Zero per-frame mesh, geometry, material, or scene-graph allocations during `sync()`.
 *
 * The parts are in `hubNpcView/`; this file keeps the import path and the exports.
 */

export { disposeSharedHubNpcCache, getSharedHubNpcCache } from './hubNpcView/cache';
export {
  BEACON_BASE_Y,
  BEACON_BOB_AMPLITUDE,
  BEACON_COLOR_HEX,
  BEACON_EMISSIVE_BASE,
  BEACON_EMISSIVE_PULSE,
  BEACON_PULSE_SPEED,
  HUB_NPC_PROFILES,
  type HubNpcVisualProfile,
} from './hubNpcView/profiles.data';
export type {
  HubNpcPose,
  HubNpcSharedMaterialKey,
  HubNpcSlot,
  HubNpcView,
  SharedHubNpcCache,
} from './hubNpcView/types';
export { createHubNpcView } from './hubNpcView/view';
