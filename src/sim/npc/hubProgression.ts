/**
 * Pure headless Outpost-04 debrief beacons and telemetry trophy wall (`src/sim/npc/hubProgression.ts`).
 *
 * Zero Three.js, zero DOM, 100% deterministic with zero randomness or wall-clock reads:
 *  - **Operator Debrief Beacons**: tracks unread Ink chapter and post-run debriefs
 *    for `pell`, `solis`, and `kroll`, driving overhead `!` markers and minimap pins.
 *  - **Telemetry & Trophy Wall**: aggregates Sector 01 3-zone clearance (`corroded_noir`,
 *    `subdeck_media`, `cyanotype_vault`, `0..3`) alongside legacy wing compatibility (`0..5`),
 *    rare neutralizations, Sector 01 boss defeat plaques, and fastest extraction tick count,
 *    validated by `HubTelemetryWallSchema`.
 *
 * The parts are in `hubProgression/`; this file keeps the import path and the exports.
 */

export {
  type ClearDebriefOptions,
  clearOperatorDebrief,
  createDebriefTracker,
  pellRequisitionTopic,
  type SyncDebriefProgressInput,
  snapshotDebriefBeacons,
  syncDebriefsFromProgress,
  type UnlockDebriefOptions,
  unlockOperatorDebrief,
} from './hubProgression/debriefs';
export {
  type DebriefBeaconsSnapshot,
  DebriefEntrySchema,
  DebriefTrackerSchema,
  type DebriefTrackerState,
  type OperatorDebriefBeaconSnapshot,
  type OperatorDebriefEntry,
} from './hubProgression/debriefTypes';
export {
  HUB_OPERATOR_DIRECTORY,
  HUB_OPERATOR_IDS,
  type HubOperatorDescriptor,
  type HubOperatorId,
} from './hubProgression/operators.data';
export { closingTalkWaits, postStoryDebriefs } from './hubProgression/postStory';
export {
  aggregateTelemetryWall,
  formatTicksAsShiftDuration,
  type HubTelemetryWall,
  HubTelemetryWallSchema,
  type TelemetryWallInput,
} from './hubProgression/telemetryWall';
export {
  SECTOR_01_TOTAL_WINGS,
  SECTOR_01_TOTAL_ZONES,
  SECTOR_01_WING_IDS,
  SECTOR_01_ZONE_DIRECTORY,
  SECTOR_01_ZONE_IDS,
  type Sector01WingId,
  type Sector01ZoneDescriptor,
  type Sector01ZoneId,
} from './hubProgression/zones.data';
