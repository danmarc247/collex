/**
 * Pure simulation Sector II (Foundry & Ferrofluid) Enemy Ecology,
 * 3-Phase Foundry Zone Boss Profiles (0.8 s invulnerability + shockwave knockback at 66%/33% HP),
 * Level-Appropriate 12-Affix Pools (0-affix Boss exemption, Lv 10 Rare affix unlock),
 * and Foundry Loot & Death Choreography Mappings.
 *
 * Pure headless TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 *
 * The parts are in `sector2Roster/`; this file keeps the import path and the exports.
 */

export { scaleTierToAffixCategory, scaleTierToLevelRole } from './scaleTiers';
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
  createSector2BossSpawnSpec,
  evaluateSector2BossPhaseShift,
  resolveSector2BossPhase,
  type Sector2BossPhaseShiftEvaluation,
  type Sector2BossSpawnSpec,
} from './sector2Roster/bosses';
export {
  SECTOR2_ZONE_BOSS_PROFILES,
  type Sector2BossArenaHazard,
  type Sector2ZoneBossPhaseProfile,
  type Sector2ZoneBossProfile,
} from './sector2Roster/bosses.data';
export {
  resolveSector2DeathChoreography,
  type Sector2ResolvedDeathChoreography,
} from './sector2Roster/deathChoreography';
export {
  SECTOR2_DEATH_CHOREOGRAPHY,
  type Sector2BossDeathArchetype,
  type Sector2DeathChoreographySpec,
  type Sector2FloorResiduePaint,
  type Sector2RareDeathVariant,
} from './sector2Roster/deathChoreography.data';
export { resolveFoundryArchetypeForSpecies } from './sector2Roster/ecology';
export {
  SECTOR2_FOUNDRY_ARCHETYPES,
  SECTOR2_ZONE_ECOLOGIES,
  type Sector2FoundryArchetypeBridge,
  type Sector2FoundryUnitRole,
  type Sector2ZonePackRoster,
} from './sector2Roster/ecology.data';
export {
  type RollSector2LootInput,
  rollSector2ZoneLoot,
  type Sector2LootItemDrop,
  type Sector2LootOutcome,
} from './sector2Roster/loot';
export { SECTOR2_LOOT_MAPPINGS, type Sector2ZoneLootMapping } from './sector2Roster/loot.data';
export {
  type BuildSector2PackInput,
  buildSector2ZonePack,
  type Sector2GeneratedPack,
  type Sector2PackMemberSpec,
} from './sector2Roster/packs';
export {
  isSector2ZoneId,
  type ResolveSector2ActiveLevelOptions,
  resolveSector2ActiveLevel,
  resolveSector2BossSpawnLevel,
} from './sector2Roster/zones';
export {
  SECTOR2_BOSS_LEVEL_DELTA,
  SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS,
  SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
  SECTOR2_BOSS_PHASE_THRESHOLDS,
  SECTOR2_CODE,
  SECTOR2_EPIC_DROP_UNLOCK_LEVEL,
  SECTOR2_HUB_ID,
  SECTOR2_ID,
  SECTOR2_NAME,
  SECTOR2_RARE_AFFIX_UNLOCK_LEVEL,
  SECTOR2_STEP_SECONDS,
  SECTOR2_ZONE_IDS,
  SECTOR2_ZONE_LEVEL_TABLE,
  type Sector2ZoneHazardSignature,
  type Sector2ZoneId,
  type Sector2ZoneProgressionSpec,
} from './sector2Roster/zones.data';
