/**
 * Pure simulation Sector III (Gallery & Optic) Enemy Ecology,
 * 3-Phase Gallery Zone Boss Profiles (0.8 s invulnerability + shockwave knockback at 66%/33% HP),
 * Level-Appropriate 12-Affix Pools (0-affix Boss exemption, Lv 10+ Rare affix active),
 * Overlay Nameplate Energy/Shield Metadata, and Gallery Loot & Death Choreography Mappings.
 *
 * Pure headless TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 *
 * The parts are in `sector3Roster/`; this file keeps the import path and the exports.
 */

export { scaleTierToAffixCategory, scaleTierToLevelRole } from './scaleTiers';
export {
  assignSector3PackAffixes,
  type RollSector3AffixesInput,
  rollSector3EnemyAffixes,
  type Sector3PackAffixAssignment,
  type Sector3PackSpawnCandidate,
} from './sector3Roster/affixes';
export {
  SECTOR3_AFFIX_IDS,
  SECTOR3_ZONE_AFFIX_POOLS,
  type Sector3ZoneAffixPool,
  type Sector3ZoneAffixWeight,
} from './sector3Roster/affixes.data';
export {
  createSector3BossSpawnSpec,
  evaluateSector3BossPhaseShift,
  resolveSector3BossPhase,
  type Sector3BossPhaseShiftEvaluation,
  type Sector3BossSpawnSpec,
} from './sector3Roster/bosses';
export {
  SECTOR3_ZONE_BOSS_PROFILES,
  type Sector3BossArenaHazard,
  type Sector3ZoneBossId,
  type Sector3ZoneBossPhaseProfile,
  type Sector3ZoneBossProfile,
} from './sector3Roster/bosses.data';
export {
  resolveSector3DeathChoreography,
  type Sector3ResolvedDeathChoreography,
} from './sector3Roster/deathChoreography';
export {
  SECTOR3_DEATH_CHOREOGRAPHY,
  type Sector3BossDeathArchetype,
  type Sector3DeathChoreographySpec,
  type Sector3FloorResiduePaint,
  type Sector3RareDeathVariant,
} from './sector3Roster/deathChoreography.data';
export {
  resolveGalleryArchetypeForSpecies,
  resolveSector3AttackRole,
  resolveSector3NameplateEnergy,
} from './sector3Roster/ecology';
export {
  SECTOR3_GALLERY_ARCHETYPES,
  SECTOR3_ZONE_ECOLOGIES,
  type Sector3AttackRole,
  type Sector3GalleryArchetypeBridge,
  type Sector3GalleryUnitRole,
  type Sector3NameplateEnergyMeta,
  type Sector3ResolvedNameplateEnergy,
  type Sector3ZonePackRoster,
} from './sector3Roster/ecology.data';
export {
  type RollSector3LootInput,
  rollSector3ZoneLoot,
  type Sector3LootItemDrop,
  type Sector3LootOutcome,
} from './sector3Roster/loot';
export { SECTOR3_LOOT_MAPPINGS, type Sector3ZoneLootMapping } from './sector3Roster/loot.data';
export {
  type BuildSector3PackInput,
  buildSector3ZonePack,
  type Sector3GeneratedPack,
  type Sector3PackMemberSpec,
} from './sector3Roster/packs';
export {
  isSector3ZoneId,
  type ResolveSector3ActiveLevelOptions,
  resolveSector3ActiveLevel,
  resolveSector3BossSpawnLevel,
} from './sector3Roster/zones';
export {
  SECTOR3_BOSS_LEVEL_DELTA,
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
  SECTOR3_BOSS_PHASE_THRESHOLDS,
  SECTOR3_CODE,
  SECTOR3_EPIC_DROP_UNLOCK_LEVEL,
  SECTOR3_HUB_ID,
  SECTOR3_ID,
  SECTOR3_KEYSTONE_UNLOCK_LEVEL,
  SECTOR3_LEGENDARY_DROP_UNLOCK_LEVEL,
  SECTOR3_NAME,
  SECTOR3_RARE_AFFIX_UNLOCK_LEVEL,
  SECTOR3_STEP_SECONDS,
  SECTOR3_ZONE_IDS,
  SECTOR3_ZONE_LEVEL_TABLE,
  type Sector3ZoneHazardSignature,
  type Sector3ZoneId,
  type Sector3ZoneProgressionSpec,
} from './sector3Roster/zones.data';
