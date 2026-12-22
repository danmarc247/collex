/**
 * Pure headless Sector 2 Zone Progression, Canonical Fixed Levels (Lv 7 / 9 / 11),
 * Fixed 3 / 4 / 5 Floor Descent, Extract Checkpoints, Death Reset, 120-Step Boss Summon,
 * and Outpost III (`hub_gallery`) Pre-Exit Lore Gate (`src/sim/systems/sector2Progress.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 * Mirrors `src/sim/systems/sectorProgress.ts` conventions for Sector II (`hub_foundry`):
 * `sodium_lightbox` (3 floors, Lv 7) -> `ferrofluid_forge` (4 floors, Lv 9) -> `amber_dew` (5 floors, Lv 11).
 *
 * The parts are in `sector2Progress/`; this file keeps the import path and the exports.
 */

export {
  getSector2FloorCheckpoint,
  resetSector2FloorCheckpointOnDeath,
  saveSector2FloorCheckpoint,
} from './sector2Progress/checkpoints';
export {
  markSector2ZoneCleared,
  markSector2ZoneInProgress,
  syncSector2ZoneFromSectorClearance,
} from './sector2Progress/clearance';
export {
  authorizeFoundryTransit,
  authorizeOutpost3Exit,
  signFoundryTelemetrySeal,
} from './sector2Progress/exitAuthorization';
export { getSector2Overview } from './sector2Progress/overview';
export {
  createSector2ProgressState,
  Outpost3GateStateSchema,
  parseSector2Progress,
  parseSector2ProgressOrDefault,
  Sector2ProgressSchema,
  Sector2ZoneIdSchema,
} from './sector2Progress/schema';
export { canTravelFromSector2ToHub } from './sector2Progress/travel';
export type {
  AuthorizeOutpost3ExitOptions,
  AuthorizeOutpost3Options,
  AuthorizeOutpost3Result,
  MarkSector2ZoneClearedOptions,
  MarkSector2ZoneInProgressOptions,
  MarkSector2ZoneResult,
  Outpost3UnlockedEvent,
  Sector2ClearanceProgressInput,
  Sector2HubTravelCheckResult,
  Sector2LevelResolveOptions,
  Sector2Overview,
  Sector2ProgressEvent,
  Sector2ProgressState,
  Sector2ZoneClearedEvent,
  Sector2ZoneOverviewEntry,
} from './sector2Progress/types';
export {
  getSector2ZoneFloorCount,
  getSector2ZoneSpec,
  isSector2ZoneUnlocked,
  resolveSector2BossLevel,
  resolveSector2ZoneLevel,
} from './sector2Progress/zoneRules';
export {
  attemptSector2Backtrack,
  type CreateSector2ZoneRunOptions,
  createSector2ZoneRunState,
  type DefeatSector2BossResult,
  type DeploySector2ZoneOptions,
  type DeploySector2ZoneResult,
  defeatSector2FinalFloorBoss,
  deploySector2Zone,
  descendSector2Floor,
  type ExtractSector2ZoneResult,
  extractSector2Zone,
  onSector2HostileDefeated,
  onSector2PlayerDeath,
  type Sector2PlayerDeathResult,
  type Sector2ZoneRunState,
  stepSector2ZoneRun,
} from './sector2Progress/zoneRun';
export {
  OUTPOST_3_HUB_ID,
  OUTPOST3_AWAITING_EXIT_LORE_PROMPT,
  OUTPOST3_GATE_STATES,
  type Outpost3GateState,
  SECTOR2_FIXED_ZONE_LEVELS,
  SECTOR2_ZONE_IDS,
  SECTOR2_ZONE_LABELS,
  SECTOR2_ZONE_MAX_FLOORS,
  SECTOR2_ZONE_SPECS,
  type Sector2ZoneBossId,
  type Sector2ZoneId,
  type Sector2ZoneSpec,
} from './sector2Progress/zones.data';
export {
  HUB_IDS,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  ZONE_CLEARANCE_STATUSES,
  type ZoneClearanceStatus,
  type ZoneProgress,
} from './sectorProgress';
