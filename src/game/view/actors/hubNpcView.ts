/**
 * Outpost-04 (`projection_sanctuary`) Living NPC & Debrief Beacon 3D View
 * (`src/game/view/actors/hubNpcView.ts`).
 *
 * Pre-allocates the figures of the Named Hub Triad (`pell`, `solis`, `kroll`) and up to 4 bystanders in
 * 3 looks (`sump_sweeper`, `offshift_runner`, `crate_courier`). Their bodies come from files
 * (`crew_*.glb`), so `loadHubCrew()` has to finish first.
 *
 * Draw-call budget: everybody with their lamps is 1 drawing, plus 1 in the shadow pass; the `!` beacons
 * of the triad are 1 more.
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
export { loadHubCrew } from './hubNpcView/crewBodies';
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
