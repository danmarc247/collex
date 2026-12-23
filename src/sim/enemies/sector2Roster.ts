/**
 * Sector II (Foundry & Ferrofluid): levels of the Zones, boss profiles, affix pools and boss names.
 * The parts are in `sector2Roster/`; this file keeps the import path and the exports.
 */

export {
  assignSector2PackAffixes,
  type RollSector2AffixesInput,
  rollSector2EnemyAffixes,
  type Sector2PackAffixAssignment,
  type Sector2PackSpawnCandidate,
} from './sector2Roster/affixes';
export {
  SECTOR2_AFFIX_IDS,
  SECTOR2_ZONE_AFFIX_POOLS,
  type Sector2ZoneAffixPool,
  type Sector2ZoneAffixWeight,
} from './sector2Roster/affixes.data';
export {
  resolveSector2BossCanonicalId,
  resolveSector2BossInfo,
  resolveSector2BossProgressId,
  resolveSector2ZoneIdForBoss,
} from './sector2Roster/bossAliases';
export {
  SECTOR2_BOSS_ALIAS_TABLE,
  type Sector2BossAliasEntry,
  type Sector2BossCanonicalId,
  type Sector2BossProgressId,
  type Sector2ZoneBossId,
} from './sector2Roster/bossAliases.data';
export {
  SECTOR2_ZONE_BOSS_PROFILES,
  type Sector2BossArenaHazard,
  type Sector2ZoneBossPhaseProfile,
  type Sector2ZoneBossProfile,
} from './sector2Roster/bosses.data';
export { resolveFoundryArchetypeForSpecies } from './sector2Roster/ecology';
export { isSector2ZoneId } from './sector2Roster/zones';
export {
  SECTOR2_BOSS_LEVEL_DELTA,
  SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS,
  SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
  SECTOR2_HUB_ID,
  SECTOR2_RARE_AFFIX_UNLOCK_LEVEL,
  SECTOR2_STEP_SECONDS,
  SECTOR2_ZONE_IDS,
  SECTOR2_ZONE_LEVEL_TABLE,
  type Sector2ZoneHazardSignature,
  type Sector2ZoneId,
  type Sector2ZoneProgressionSpec,
} from './sector2Roster/zones.data';
