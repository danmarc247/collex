/**
 * Sector III (Gallery & Optic): levels of the Zones, boss profiles, affix pools and energy shields.
 * The parts are in `sector3Roster/`; this file keeps the import path and the exports.
 */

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
  SECTOR3_ZONE_BOSS_PROFILES,
  type Sector3BossArenaHazard,
  type Sector3ZoneBossId,
  type Sector3ZoneBossPhaseProfile,
  type Sector3ZoneBossProfile,
} from './sector3Roster/bosses.data';
export {
  resolveGalleryArchetypeForSpecies,
  resolveSector3NameplateEnergy,
} from './sector3Roster/ecology';
export {
  SECTOR3_GALLERY_ARCHETYPES,
  type Sector3AttackRole,
  type Sector3GalleryArchetypeBridge,
  type Sector3GalleryUnitRole,
  type Sector3NameplateEnergyMeta,
  type Sector3ResolvedNameplateEnergy,
} from './sector3Roster/ecology.data';
export {
  SECTOR3_BOSS_LEVEL_DELTA,
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
  SECTOR3_CODE,
  SECTOR3_HUB_ID,
  SECTOR3_ID,
  SECTOR3_NAME,
  SECTOR3_RARE_AFFIX_UNLOCK_LEVEL,
  SECTOR3_STEP_SECONDS,
  SECTOR3_ZONE_IDS,
  SECTOR3_ZONE_LEVEL_TABLE,
  type Sector3ZoneHazardSignature,
  type Sector3ZoneId,
  type Sector3ZoneProgressionSpec,
} from './sector3Roster/zones.data';
