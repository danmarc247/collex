/**
 * Pure headless Sector 01 Dispatch & Bounty Board simulation (`src/sim/systems/hubBounties.ts`).
 *
 * Zero Three.js, zero DOM, zero unseeded randomness, zero wall-clock reads.
 * Provides:
 *  - Deterministic shift bounty generation seeded by `(seed, runCount)`
 *  - Bounty progress tracking, completion, and claimable scrip + Tier-appropriate gear payouts
 *  - Zod persistence schema (`HubBountiesSchema`)
 *  - Sector 01 Threat Dossier builder (active Rare enemy affixes, Capstone Boss threat summary,
 *    current Progressive Rarity Tier unlock ceiling & next milestone)
 *  - Direct Sector 01 Wing checkpoint deployment validation (`1..5`)
 *
 * The parts are in `hubBounties/`; this file keeps the import path and the exports.
 */

export { SECTOR1_ZONE_BOSS_NAMES, SHIFT_BOUNTY_COUNT } from './hubBounties/bounties.data';
export {
  getSector1WingSpec,
  getWingDeploymentOptions,
  isValidSector1Wing,
  type Sector1DeploymentOption,
  type SelectDeployWingResult,
  selectDeployWing,
  unlockWingCheckpoint,
  validateWingDeployment,
  type WingDeploymentValidation,
} from './hubBounties/deployment';
export {
  buildSector1ThreatDossier,
  type Sector1ThreatDossier,
  selectActiveSector1RareAffixes,
  type ThreatDossierInput,
} from './hubBounties/dossier';
export {
  type CreateHubBountiesOptions,
  capBountyRewards,
  createHubBountiesState,
  type GenerateShiftBountiesOptions,
  generateShiftBounties,
  refreshShiftBounties,
} from './hubBounties/generate';
export {
  type BountyProgressResult,
  type ClaimAllBountiesResult,
  type ClaimBountyResult,
  claimAllCompletedBounties,
  claimBountyReward,
  recordBountyProgress,
} from './hubBounties/progress';
export {
  BountyObjectiveKindSchema,
  BountyStatusSchema,
  HubBountiesSchema,
  parseHubBountiesState,
  Sector1WingIndexSchema,
  ShiftBountySchema,
  serializeHubBountiesState,
} from './hubBounties/schema';
export {
  type BossPhaseWarning,
  type CapstoneBossSummary,
  type RareAffixIntel,
  SECTOR1_CAPSTONE_BOSS,
  SECTOR1_RARE_AFFIX_IDS,
  SECTOR1_RARE_AFFIXES,
  type Sector1RareAffixId,
} from './hubBounties/threats.data';
export {
  BOUNTY_OBJECTIVE_KINDS,
  BOUNTY_STATUSES,
  type BountyObjectiveKind,
  type BountyStatus,
  type HubBountiesState,
  type ShiftBounty,
} from './hubBounties/types';
export {
  SECTOR1_WING_COUNT,
  SECTOR1_WING_INDICES,
  SECTOR1_WINGS,
  type Sector1WingIndex,
  type Sector1WingSpec,
} from './hubBounties/wings.data';
