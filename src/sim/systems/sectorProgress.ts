/**
 * Pure headless Sector 1 Zone Clearance Overview, Outpost II Hub Gate,
 * and Final Map Lock Invariant (`src/sim/systems/sectorProgress.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Tracks clearance (`'uncleared' | 'in_progress' | 'cleared'`) and boss defeat state
 * for every Sector 1 combat zone (`corroded_noir`, `subdeck_media`, `cyanotype_vault`).
 *
 * The parts are in `sectorProgress/`; this file keeps the import path and the exports.
 */

export {
  getFloorCheckpoint,
  resetFloorCheckpointOnDeath,
  saveFloorCheckpoint,
} from './sectorProgress/checkpoints';
export { markZoneCleared, markZoneInProgress, syncZoneFromSectorClearance } from './sectorProgress/clearance';
export {
  authorizeKrollTransit,
  authorizeOutpost2Exit,
  signOutpostTelemetrySeal,
} from './sectorProgress/exitAuthorization';
export { getSector1Overview } from './sectorProgress/overview';
export {
  createSectorProgressState,
  HubIdSchema,
  Outpost2GateStateSchema,
  parseSectorProgress,
  parseSectorProgressOrDefault,
  Sector1ZoneIdSchema,
  SectorProgressSchema,
  ZoneClearanceStatusSchema,
} from './sectorProgress/schema';
export { canTravelToHub, isFinalSectorUnlocked } from './sectorProgress/travel';
export type {
  AuthorizeOutpost2ExitOptions,
  AuthorizeOutpost2Options,
  AuthorizeOutpost2Result,
  HubTravelCheckResult,
  MarkZoneClearedOptions,
  MarkZoneInProgressOptions,
  MarkZoneResult,
  NextHubUnlockedEvent,
  Sector1Overview,
  Sector1ZoneOverviewEntry,
  SectorClearanceProgressInput,
  SectorProgressEvent,
  SectorProgressState,
  ZoneClearedEvent,
  ZoneProgress,
} from './sectorProgress/types';
export { isZoneUnlocked } from './sectorProgress/zoneRules';
export {
  AWAITING_EXIT_LORE_PROMPT,
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  OUTPOST2_GATE_STATES,
  type Outpost2GateState,
  SECTOR1_ZONE_IDS,
  SECTOR1_ZONE_LABELS,
  SECTOR1_ZONE_MAX_FLOORS,
  type Sector1ZoneId,
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
} from './sectorProgress/zones.data';
