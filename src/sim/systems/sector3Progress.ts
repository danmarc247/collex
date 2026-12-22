/**
 * Pure headless Sector 3 (`SECTOR III — GALLERY & OPTIC`) Zone Progression,
 * Canonical Fixed Levels (Lv 13 / 15 / 17), Fixed 3 / 4 / 5 Floor Descent,
 * Extract Checkpoints, Death Reset, 120-Step Boss Summon, and Outpost IV (`hub_bleach`)
 * Pre-Exit Briefing & Optic Telemetry Gate (`src/sim/systems/sector3Progress.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Mirrors `src/sim/systems/sector2Progress.ts` conventions for Sector III (`hub_gallery`):
 * `bloom_gallery` (3 floors, Lv 13) -> `triptych_monolith` (4 floors, Lv 15) -> `polarized_prism` (5 floors, Lv 17).
 *
 * The parts are in `sector3Progress/`; this file keeps the import path and the exports.
 */

export {
  getSector3FloorCheckpoint,
  resetSector3FloorCheckpointOnDeath,
  saveSector3FloorCheckpoint,
} from './sector3Progress/checkpoints';
export {
  markSector3ZoneCleared,
  markSector3ZoneInProgress,
  syncSector3ZoneFromSectorClearance,
} from './sector3Progress/clearance';
export {
  authorizeGalleryTransit,
  authorizeOutpost3ForSector3,
  authorizeOutpost4Exit,
  completeSector3PreExitBriefing,
  signGalleryTelemetrySeal,
} from './sector3Progress/exitAuthorization';
export { getSector3Overview } from './sector3Progress/overview';
export {
  createSector3ProgressState,
  Outpost4GateStateSchema,
  parseSector3Progress,
  parseSector3ProgressOrDefault,
  Sector3ProgressSchema,
  Sector3ZoneIdSchema,
  serializeSector3Progress,
} from './sector3Progress/schema';
export { canTravelFromSector3ToHub } from './sector3Progress/travel';
export type {
  AuthorizeOutpost4ExitOptions,
  AuthorizeOutpost4Options,
  AuthorizeOutpost4Result,
  CreateSector3ProgressOptions,
  MarkSector3ZoneClearedOptions,
  MarkSector3ZoneInProgressOptions,
  MarkSector3ZoneResult,
  Outpost4UnlockedEvent,
  Sector3ClearanceProgressInput,
  Sector3HubTravelCheckResult,
  Sector3LevelResolveOptions,
  Sector3Overview,
  Sector3ProgressEvent,
  Sector3ProgressState,
  Sector3ZoneClearedEvent,
  Sector3ZoneOverviewEntry,
} from './sector3Progress/types';
export {
  getSector3ZoneConfig,
  getSector3ZoneFloorCount,
  getSector3ZoneSpec,
  isSector3ZoneUnlocked,
  resolveSector3BossLevel,
  resolveSector3ZoneLevel,
} from './sector3Progress/zoneRules';
export {
  attemptSector3Backtrack,
  type CreateSector3ZoneRunOptions,
  createSector3ZoneRunState,
  type DefeatSector3BossResult,
  type DeploySector3ZoneOptions,
  type DeploySector3ZoneResult,
  defeatSector3FinalFloorBoss,
  deploySector3Zone,
  descendSector3Floor,
  type ExtractSector3ZoneResult,
  extractSector3Zone,
  onSector3HostileDefeated,
  onSector3PlayerDeath,
  type Sector3PlayerDeathResult,
  type Sector3ZoneRunState,
  stepSector3ZoneRun,
} from './sector3Progress/zoneRun';
export {
  OUTPOST_3_HUB_ID,
  OUTPOST_4_HUB_ID,
  OUTPOST4_AWAITING_EXIT_LORE_PROMPT,
  OUTPOST4_GATE_STATES,
  type Outpost4GateState,
  SECTOR3_CODE,
  SECTOR3_FIXED_ZONE_LEVELS,
  SECTOR3_ID,
  SECTOR3_NAME,
  SECTOR3_ZONE_CONFIGS,
  SECTOR3_ZONE_IDS,
  SECTOR3_ZONE_LABELS,
  SECTOR3_ZONE_MAX_FLOORS,
  SECTOR3_ZONE_SPECS,
  type Sector3ZoneBossId,
  type Sector3ZoneConfig,
  type Sector3ZoneId,
  type Sector3ZoneSpec,
} from './sector3Progress/zones.data';
export {
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
  type ZoneProgress,
} from './sectorProgress';
