/**
 * Facade for simulation flow, hub travel, zone deployment/descent, and boss step orchestration.
 * Decomposed into cohesive submodules:
 * - ./flowState: shared sector state, prologue onboarding, stats/passives, level lifecycle
 * - ./flowZone: Sector 1-3 zone deployment, floor descent, backtrack, extraction, HUD snapshots
 * - ./flowBoss: Sector 1-3 live floor/boss step handlers and registry wiring
 * - ./resumePoint: where a game closed in a Zone goes on
 * - ./lateSector{Progress,Run,Flow}: Zones of Sectors IV and V
 * - ./campaignGate: what the outpost gates allow
 * - ./flowHub: hub travel, transit authorization, respawn, interactables, and simCommand
 */

export {
  deployFinale,
  deployRegisteredZone,
  deployZoneFromGate,
  type FinaleStory,
  finaleMissing,
  isOutpostOpen,
} from './campaignGate';
export { sector1Step, sector2Step, sector3Step } from './flowBoss';
export {
  authorizeSector1KrollTransit,
  authorizeSector1Outpost2Exit,
  authorizeSector2FoundryTransit,
  authorizeSector2Outpost3Exit,
  authorizeSector3GalleryTransit,
  authorizeSector3Outpost3,
  authorizeSector3Outpost4Exit,
  canTravelToOutpost2,
  canTravelToOutpost3,
  canTravelToOutpost4,
  completeSector1PreExitBriefing,
  completeSector2PreExitBriefing,
  completeSector3PreExitBriefing,
  computeDeathPenalty,
  interactStep,
  respawn,
  signSector1TelemetrySeal,
  signSector2FoundryTelemetrySeal,
  signSector3GalleryTelemetrySeal,
  simCommand,
  travel,
  travelToSector2Hub,
  travelToSector3Hub,
  travelToSectorHub,
  updateNear,
} from './flowHub';
export {
  advancePrologueEvent,
  completePrologueHubBriefing,
  type DeploySector1ZoneOptions,
  type DeploySector1ZoneResult,
  type DeploySector2ZoneOptions,
  type DeploySector2ZoneResult,
  type DeploySector3ZoneOptions,
  type DeploySector3ZoneResult,
  type DescendSector1FloorResult,
  type DescendSector2FloorResult,
  type DescendSector3FloorResult,
  deployPrologueZone0,
  type ExtractSector1ZoneResult,
  type ExtractSector2ZoneResult,
  type ExtractSector3ZoneResult,
  ensurePlayer,
  enterLevel,
  getCampaignZoneEffectiveLevel,
  getPrologueHudState,
  getPrologueState,
  hasEquipmentChanged,
  hubSector,
  isOutpost2Open,
  isPostFinaleFreeroam,
  isPrologueZone1Unlocked,
  legacyOutpost,
  levelSeed,
  loadLevel,
  nextStop,
  type PrologueHudState,
  recordFinaleBossDefeated,
  refreshStats,
  restockLevel,
  restockLevelFor,
  resumePrologue,
  type Sector1HudSnapshot,
  type Sector2HudSnapshot,
  type Sector3HudSnapshot,
  sceneLevel,
  stepPrologue,
  syncPassivesForLevel,
  vendorStock,
} from './flowState';
export {
  attemptSector1Backtrack,
  attemptSector2Backtrack,
  attemptSector3Backtrack,
  deploySector1Zone,
  deploySector2Zone,
  deploySector3Zone,
  descendSector1Floor,
  descendSector2Floor,
  descendSector3Floor,
  extractSector1Zone,
  extractSector2Zone,
  extractSector3Zone,
  getActiveFloorDescent,
  getSector1FloorDescent,
  getSector1HudSnapshot,
  getSector1Progress,
  getSector2FloorDescent,
  getSector2HudSnapshot,
  getSector2Progress,
  getSector3FloorDescent,
  getSector3HudSnapshot,
  getSector3Progress,
} from './flowZone';
export { deployLateZone, getLateFloorDescent } from './lateSectorFlow';
export { signOutpost5 } from './lateSectorProgress';
export { dropResume, offeredResume, resumeFloor } from './resumePoint';
