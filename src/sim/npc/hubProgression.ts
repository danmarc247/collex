/**
 * Pure headless Outpost-04 Hub Progression, Debrief Beacons, Telemetry Trophy Wall,
 * and Environmental Evolution (`src/sim/npc/hubProgression.ts`).
 *
 * Zero Three.js, zero DOM, 100% deterministic with zero randomness or wall-clock reads:
 *  - **Operator Debrief Beacons**: tracks unread Ink chapter and post-run debriefs
 *    for `pell`, `solis`, and `kroll`, driving overhead `!` markers and minimap pins.
 *  - **Telemetry & Trophy Wall**: aggregates Sector 01 3-zone clearance (`corroded_noir`,
 *    `subdeck_media`, `cyanotype_vault`, `0..3`) alongside legacy wing compatibility (`0..5`),
 *    rare neutralizations, Sector 01 boss defeat plaques, and fastest extraction tick count,
 *    validated by `HubTelemetryWallSchema`.
 *  - **Environmental Evolution**: deterministic Outpost-04 supply crate stacking,
 *    frozen bulkhead chronometer state, and post-death countermeasure rack highlights
 *    derived solely from `(deaths, runs, know)`.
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
  advanceHubShiftIntro,
  createHubProgression,
  type HubProgressionOptions,
  type HubProgressionSnapshot,
  type HubProgressionState,
  snapshotHubProgression,
} from './hubProgression/progression';
export {
  type CountermeasureTier,
  computeStagingEvolution,
  type KnowledgeBand,
  STAGING_EVOLUTION_CONSTANTS,
  type StagingEvolutionInput,
  StagingEvolutionSchema,
  type StagingEvolutionState,
} from './hubProgression/staging';
export {
  aggregateTelemetryWall,
  type ExtractionRunUpdate,
  formatTicksAsShiftDuration,
  type HubTelemetryWall,
  HubTelemetryWallSchema,
  recordExtractionRun,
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
