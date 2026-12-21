/**
 * Pure simulation Sector II (Foundry & Ferrofluid) Enemy Ecology,
 * 3-Phase Foundry Zone Boss Profiles (0.8 s invulnerability + shockwave knockback at 66%/33% HP),
 * Level-Appropriate 12-Affix Pools (0-affix Boss exemption, Lv 10 Rare affix unlock),
 * and Foundry Loot & Death Choreography Mappings.
 *
 * Pure headless TypeScript: zero Three.js, zero DOM, zero wall-clock timers, zero ambient RNG.
 */

import { BOSS_PHASE_THRESHOLDS, type BossPatternId, type BossPhase } from '../ai/bossChoreography';
import { maxEligibleTierForLevel, rollDynamicRarity } from '../items/dynamicRarityScaling';
import type { Tier } from '../items/types';
import type { EnemyKind } from '../level/schema';
import { createRng, deriveSeed } from '../rng';
import {
  CAMPAIGN_AFFIX_CLUSTER_RADIUS_M,
  CAMPAIGN_AFFIX_MAX_PER_CLUSTER,
  CAMPAIGN_AFFIX_MIN_SEPARATION_M,
  ENEMY_AFFIX_IDS,
  ENEMY_AFFIX_POOL,
  type EnemyAffixCategory,
  type EnemyAffixDef,
  type EnemyAffixId,
  rollEnemyAffixCount,
} from '../systems/enemyAffixes';
import { BOSS_LEVEL_DELTA, type EnemyLevelRole, rollEnemySpawnLevel } from '../systems/enemyLevelScaling';
import {
  ACT2_ENEMY_ROSTER,
  ACT2_REWARD_PROFILES,
  ACT2_TIER4_RELIC_CATALOG,
  type Act2BossPatternId,
  type Act2EnemyArchetypeDef,
  type Act2EnemyKind,
  type Act2RewardProfileId,
} from './act2FoundryRoster';
import {
  type BossArchetype,
  type ScaleTier,
  type SpeciesSpec,
  TILESET_BOSS_ARCHETYPES,
  TILESET_ECOLOGIES,
  type TilesetEcology,
} from './ecology';

export const SECTOR2_ID = 2 as const;
export const SECTOR2_CODE = 'II' as const;
export const SECTOR2_NAME = 'SECTOR II — FOUNDRY & FERROFLUID' as const;
export const SECTOR2_HUB_ID = 'hub_foundry' as const;

export const SECTOR2_ZONE_IDS = ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'] as const;
export type Sector2ZoneId = (typeof SECTOR2_ZONE_IDS)[number];

export const SECTOR2_STEP_SECONDS = 1 / 60;

/** 0.8 s at 60 Hz fixed simulation rate. */
export const SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS = 48;
export const SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS =
  SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS * SECTOR2_STEP_SECONDS;

export const SECTOR2_BOSS_PHASE_THRESHOLDS = BOSS_PHASE_THRESHOLDS;
export const SECTOR2_BOSS_LEVEL_DELTA = BOSS_LEVEL_DELTA;

/** Campaign milestone constants from `docs/engineering/campaign-zone-level-table.md`. */
export const SECTOR2_RARE_AFFIX_UNLOCK_LEVEL = 10;
export const SECTOR2_EPIC_DROP_UNLOCK_LEVEL = 12;

export type Sector2ZoneHazardSignature =
  'thermal_crucible' | 'ferrofluid_viscosity' | 'condensation_resonance';

export interface Sector2ZoneProgressionSpec {
  readonly zoneNumber: 4 | 5 | 6;
  readonly zoneId: Sector2ZoneId;
  readonly label: string;
  readonly hubId: typeof SECTOR2_HUB_ID;
  readonly floorRange: readonly [3, 5];
  readonly fixedZoneLevel: 7 | 9 | 11;
  readonly expectedExitLevelRange: readonly [number, number];
  readonly canonicalBossLevel: 10 | 12 | 14;
  readonly bossName: string;
  readonly rareAffixesActiveAtZoneEntry: boolean;
  readonly epicDropUnlockInZone: boolean;
  readonly hazardSignature: Sector2ZoneHazardSignature;
}

export const SECTOR2_ZONE_LEVEL_TABLE: Readonly<Record<Sector2ZoneId, Sector2ZoneProgressionSpec>> = {
  sodium_lightbox: {
    zoneNumber: 4,
    zoneId: 'sodium_lightbox',
    label: 'SODIUM LIGHTBOX',
    hubId: SECTOR2_HUB_ID,
    floorRange: [3, 5],
    fixedZoneLevel: 7,
    expectedExitLevelRange: [8, 9],
    canonicalBossLevel: 10,
    bossName: 'MONOLITH ARBITER',
    rareAffixesActiveAtZoneEntry: false,
    epicDropUnlockInZone: false,
    hazardSignature: 'thermal_crucible',
  },
  ferrofluid_forge: {
    zoneNumber: 5,
    zoneId: 'ferrofluid_forge',
    label: 'FERROFLUID FORGE',
    hubId: SECTOR2_HUB_ID,
    floorRange: [3, 5],
    fixedZoneLevel: 9,
    expectedExitLevelRange: [10, 11],
    canonicalBossLevel: 12,
    bossName: 'COPPER-OXIDE PRIME',
    rareAffixesActiveAtZoneEntry: true,
    epicDropUnlockInZone: true,
    hazardSignature: 'ferrofluid_viscosity',
  },
  amber_dew: {
    zoneNumber: 6,
    zoneId: 'amber_dew',
    label: 'AMBER DEW',
    hubId: SECTOR2_HUB_ID,
    floorRange: [3, 5],
    fixedZoneLevel: 11,
    expectedExitLevelRange: [12, 13],
    canonicalBossLevel: 14,
    bossName: 'AMBER MANIFOLD',
    rareAffixesActiveAtZoneEntry: true,
    epicDropUnlockInZone: true,
    hazardSignature: 'condensation_resonance',
  },
};

export function isSector2ZoneId(value: string | undefined | null): value is Sector2ZoneId {
  return value === 'sodium_lightbox' || value === 'ferrofluid_forge' || value === 'amber_dew';
}

export interface ResolveSector2ActiveLevelOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

/**
 * Resolves the active level for a Sector 2 Zone.
 * - Initial campaign pass (`dynamicScaling` false): uses canonical fixed zone level (`7 | 9 | 11`).
 * - Post-15-zones dynamic scaling (`dynamicScaling` true): scales to `playerLevel` (clamped >= 1).
 */
export function resolveSector2ActiveLevel(
  zoneId: Sector2ZoneId,
  options: ResolveSector2ActiveLevelOptions = {},
): number {
  if (options.dynamicScaling && options.playerLevel !== undefined && Number.isFinite(options.playerLevel)) {
    return Math.max(1, Math.floor(options.playerLevel));
  }
  return SECTOR2_ZONE_LEVEL_TABLE[zoneId].fixedZoneLevel;
}

/**
 * Resolves Sector 2 Boss spawn level (`activeLevel + 3` / `playerLevel + 3`).
 */
export function resolveSector2BossSpawnLevel(baseLevel: number): number {
  const safeBase = Number.isFinite(baseLevel) ? Math.max(1, Math.floor(baseLevel)) : 1;
  return safeBase + SECTOR2_BOSS_LEVEL_DELTA;
}

// ============================================================================
// Sector 2 Foundry Enemy Ecology & Zone Pack Rosters
// ============================================================================

export type Sector2FoundryUnitRole =
  'crucible_artillery' | 'ferrofluid_pursuer' | 'sodium_arc_skirmisher' | 'slag_heavy_chassis';

export interface Sector2FoundryArchetypeBridge {
  readonly archetypeId: Act2EnemyKind;
  readonly baseKind: Exclude<EnemyKind, 'understudy'>;
  readonly industrialRole: Sector2FoundryUnitRole;
  readonly rareDeathVariant: Sector2RareDeathVariant;
  readonly stats: Act2EnemyArchetypeDef;
}

export const SECTOR2_FOUNDRY_ARCHETYPES: Readonly<Record<Act2EnemyKind, Sector2FoundryArchetypeBridge>> = {
  foundry_smelter: {
    archetypeId: 'foundry_smelter',
    baseKind: 'heretic',
    industrialRole: 'crucible_artillery',
    rareDeathVariant: 'thermal_slag_meltdown',
    stats: ACT2_ENEMY_ROSTER.foundry_smelter,
  },
  ferrofluid_hound: {
    archetypeId: 'ferrofluid_hound',
    baseKind: 'runner',
    industrialRole: 'ferrofluid_pursuer',
    rareDeathVariant: 'sheared_scanline_collapse',
    stats: ACT2_ENEMY_ROSTER.ferrofluid_hound,
  },
  sodium_arc_drone: {
    archetypeId: 'sodium_arc_drone',
    baseKind: 'drone',
    industrialRole: 'sodium_arc_skirmisher',
    rareDeathVariant: 'capacitor_arc_shortout',
    stats: ACT2_ENEMY_ROSTER.sodium_arc_drone,
  },
  slag_brute: {
    archetypeId: 'slag_brute',
    baseKind: 'enforcer',
    industrialRole: 'slag_heavy_chassis',
    rareDeathVariant: 'thermal_slag_meltdown',
    stats: ACT2_ENEMY_ROSTER.slag_brute,
  },
};

export interface Sector2ZonePackRoster {
  readonly zoneId: Sector2ZoneId;
  readonly tilesetPrefix: 'Scanline' | 'Ferro' | 'Spore';
  readonly ecology: TilesetEcology;
  readonly packTotalRange: readonly [number, number];
  readonly packSizeRange: readonly [number, number];
  readonly eliteLeaderChance: number;
  readonly tierWeights: Readonly<Record<Exclude<ScaleTier, 'boss'>, number>>;
  readonly foundryArchetypeWeights: Readonly<Record<Act2EnemyKind, number>>;
}

function requireTilesetEcology(zoneId: Sector2ZoneId): TilesetEcology {
  const eco = TILESET_ECOLOGIES[zoneId];
  if (!eco) {
    throw new Error(`Missing TilesetEcology for Sector 2 zone: ${zoneId}`);
  }
  return eco;
}

export const SECTOR2_ZONE_ECOLOGIES: Readonly<Record<Sector2ZoneId, Sector2ZonePackRoster>> = {
  sodium_lightbox: {
    zoneId: 'sodium_lightbox',
    tilesetPrefix: 'Scanline',
    ecology: requireTilesetEcology('sodium_lightbox'),
    packTotalRange: [240, 290],
    packSizeRange: [7, 12],
    eliteLeaderChance: 0.25,
    tierWeights: {
      swarm: 28,
      core: 48,
      heavy: 16,
      elite: 8,
    },
    foundryArchetypeWeights: {
      foundry_smelter: 34,
      sodium_arc_drone: 32,
      ferrofluid_hound: 18,
      slag_brute: 16,
    },
  },
  ferrofluid_forge: {
    zoneId: 'ferrofluid_forge',
    tilesetPrefix: 'Ferro',
    ecology: requireTilesetEcology('ferrofluid_forge'),
    packTotalRange: [255, 305],
    packSizeRange: [7, 13],
    eliteLeaderChance: 0.28,
    tierWeights: {
      swarm: 24,
      core: 46,
      heavy: 20,
      elite: 10,
    },
    foundryArchetypeWeights: {
      ferrofluid_hound: 34,
      slag_brute: 28,
      foundry_smelter: 20,
      sodium_arc_drone: 18,
    },
  },
  amber_dew: {
    zoneId: 'amber_dew',
    tilesetPrefix: 'Spore',
    ecology: requireTilesetEcology('amber_dew'),
    packTotalRange: [270, 320],
    packSizeRange: [8, 14],
    eliteLeaderChance: 0.32,
    tierWeights: {
      swarm: 22,
      core: 44,
      heavy: 22,
      elite: 12,
    },
    foundryArchetypeWeights: {
      slag_brute: 28,
      foundry_smelter: 26,
      sodium_arc_drone: 24,
      ferrofluid_hound: 22,
    },
  },
};

/** Maps any Sector 2 ecology species (`SpeciesSpec`) to its Foundry tactical archetype. */
export function resolveFoundryArchetypeForSpecies(species: SpeciesSpec): Act2EnemyKind {
  switch (species.baseKind) {
    case 'runner':
      return 'ferrofluid_hound';
    case 'drone':
      return 'sodium_arc_drone';
    case 'heretic':
      return 'foundry_smelter';
    case 'enforcer':
      return 'slag_brute';
    case 'standin':
    case 'understudy':
      return species.tier === 'heavy' || species.tier === 'elite' ? 'slag_brute' : 'foundry_smelter';
  }
}

export function scaleTierToLevelRole(tier: ScaleTier): EnemyLevelRole {
  switch (tier) {
    case 'swarm':
      return 'swarm';
    case 'core':
      return 'core';
    case 'heavy':
      return 'heavy';
    case 'elite':
      return 'elite';
    case 'boss':
      return 'boss';
  }
}

export function scaleTierToAffixCategory(tier: ScaleTier): EnemyAffixCategory {
  if (tier === 'boss') return 'boss';
  if (tier === 'elite') return 'rare';
  return 'common';
}

// ============================================================================
// Level-Appropriate 12-Affix Pools & Anti-Clumping Pack Assignment
// ============================================================================

export const SECTOR2_AFFIX_IDS: readonly EnemyAffixId[] = ENEMY_AFFIX_IDS;

export interface Sector2ZoneAffixWeight {
  readonly id: EnemyAffixId;
  readonly weight: number;
  readonly foundrySignature: string;
}

export interface Sector2ZoneAffixPool {
  readonly zoneId: Sector2ZoneId;
  readonly canonicalZoneLevel: 7 | 9 | 11;
  readonly rareUnlockLevel: typeof SECTOR2_RARE_AFFIX_UNLOCK_LEVEL;
  readonly bossAffixCount: 0;
  readonly entries: readonly Sector2ZoneAffixWeight[];
}

export const SECTOR2_ZONE_AFFIX_POOLS: Readonly<Record<Sector2ZoneId, Sector2ZoneAffixPool>> = {
  sodium_lightbox: {
    zoneId: 'sodium_lightbox',
    canonicalZoneLevel: 7,
    rareUnlockLevel: SECTOR2_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'thermal_slag', weight: 18, foundrySignature: 'Sodium crucible ignition discharge' },
      { id: 'arc_capacitor', weight: 16, foundrySignature: 'High-voltage vapor-lamp ballast arc' },
      { id: 'split_volley', weight: 12, foundrySignature: 'Refracted sodium emitter array' },
      { id: 'overclocked_servos', weight: 10, foundrySignature: 'Thermal-expanded actuator drive' },
      { id: 'reactive_plating', weight: 8, foundrySignature: 'Slag-ceramic impact baffle' },
      { id: 'shield_projector', weight: 7, foundrySignature: 'Eddy-current induction shroud' },
      { id: 'kinetic_suppressor', weight: 7, foundrySignature: 'Hydraulic recoil dampener' },
      { id: 'signal_jammer', weight: 6, foundrySignature: 'Ballast EMI static burst' },
      { id: 'coolant_leak', weight: 5, foundrySignature: 'Ruptured heat-exchanger line' },
      { id: 'vampiric_siphon', weight: 4, foundrySignature: 'Thermal-recovery condenser tap' },
      { id: 'phase_flicker', weight: 4, foundrySignature: 'Heat-haze optical distortion step' },
      { id: 'volatile_core', weight: 3, foundrySignature: 'Over-pressurized sodium vessel' },
    ],
  },
  ferrofluid_forge: {
    zoneId: 'ferrofluid_forge',
    canonicalZoneLevel: 9,
    rareUnlockLevel: SECTOR2_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'shield_projector', weight: 16, foundrySignature: 'Suspended ferrofluid containment shell' },
      { id: 'vampiric_siphon', weight: 15, foundrySignature: 'Ferro-hydraulic integrity siphon' },
      { id: 'reactive_plating', weight: 13, foundrySignature: 'Magnetized iron-slag composite plate' },
      { id: 'kinetic_suppressor', weight: 11, foundrySignature: 'High-viscosity magnetic damper' },
      { id: 'thermal_slag', weight: 9, foundrySignature: 'Induction-heated slag rounds' },
      { id: 'arc_capacitor', weight: 8, foundrySignature: 'Stator-coil arc discharge' },
      { id: 'overclocked_servos', weight: 7, foundrySignature: 'High-torque magnetic drive' },
      { id: 'phase_flicker', weight: 6, foundrySignature: 'Ferro-coil micro-displacement pulse' },
      { id: 'volatile_core', weight: 5, foundrySignature: 'Pressurized ferro-crucible rupture' },
      { id: 'split_volley', weight: 4, foundrySignature: 'Dual-nozzle slag splitter' },
      { id: 'signal_jammer', weight: 3, foundrySignature: 'Flux-gate telemetry scramble' },
      { id: 'coolant_leak', weight: 3, foundrySignature: 'Corrosive quench-bath seepage' },
    ],
  },
  amber_dew: {
    zoneId: 'amber_dew',
    canonicalZoneLevel: 11,
    rareUnlockLevel: SECTOR2_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'coolant_leak', weight: 15, foundrySignature: 'Pressurized amber-dew solvent vent' },
      { id: 'volatile_core', weight: 14, foundrySignature: 'Unstable thermal-magnetic plenum core' },
      { id: 'phase_flicker', weight: 13, foundrySignature: 'Resonance-coupled phase shift' },
      { id: 'signal_jammer', weight: 11, foundrySignature: 'Condenser-plenum telemetry jammer' },
      { id: 'vampiric_siphon', weight: 9, foundrySignature: 'Closed-loop fluid reclamation siphon' },
      { id: 'shield_projector', weight: 8, foundrySignature: 'Dielectric condensation barrier' },
      { id: 'thermal_slag', weight: 7, foundrySignature: 'Superheated condensation droplet burst' },
      { id: 'arc_capacitor', weight: 6, foundrySignature: 'Resonance-coil capacitor arc' },
      { id: 'split_volley', weight: 5, foundrySignature: 'Multi-orifice condenser manifold' },
      { id: 'reactive_plating', weight: 5, foundrySignature: 'Amber-encrusted slag plating' },
      { id: 'kinetic_suppressor', weight: 4, foundrySignature: 'High-density fluid drag field' },
      { id: 'overclocked_servos', weight: 3, foundrySignature: 'Over-driven pressure turbine' },
    ],
  },
};

export interface RollSector2AffixesInput {
  readonly seed: number;
  readonly enemyId: number | string;
  readonly zoneId: Sector2ZoneId;
  readonly unitLevel: number;
  readonly category: EnemyAffixCategory;
}

/**
 * Deterministically selects `0..3` unique affixes from the zone's weighted 12-affix pool:
 * - `boss`: ALWAYS `[]` (0-affix Boss exemption).
 * - `rare`: `0` at Lv <= 9, `1` at Lv 10..19, `1..2` at Lv 20..29, `2..3` at Lv 30+.
 * - `common`: `0` at Lv 1, infrequent `1` at Lv 2..29, rare `2` at Lv 30+.
 */
export function rollSector2EnemyAffixes(input: RollSector2AffixesInput): readonly EnemyAffixId[] {
  if (input.category === 'boss') {
    return [];
  }

  const rng = createRng(deriveSeed(input.seed, `s2_affix:${input.zoneId}:${input.enemyId}`));
  const countRoll = rng.next();
  const count = rollEnemyAffixCount(input.unitLevel, input.category, countRoll);
  if (count <= 0) {
    return [];
  }

  const poolEntries = [...SECTOR2_ZONE_AFFIX_POOLS[input.zoneId].entries];
  const targetCount = Math.min(count, poolEntries.length);
  const picked: EnemyAffixId[] = [];

  for (let i = 0; i < targetCount; i++) {
    let totalWeight = 0;
    for (const entry of poolEntries) {
      totalWeight += entry.weight;
    }
    if (totalWeight <= 0) break;

    let cursor = rng.next() * totalWeight;
    let chosenIdx = poolEntries.length - 1;
    for (let j = 0; j < poolEntries.length; j++) {
      const entry = poolEntries[j];
      if (!entry) continue;
      if (cursor < entry.weight) {
        chosenIdx = j;
        break;
      }
      cursor -= entry.weight;
    }
    const [chosen] = poolEntries.splice(chosenIdx, 1);
    if (chosen) {
      picked.push(chosen.id);
    }
  }

  return picked;
}

export interface Sector2PackSpawnCandidate {
  readonly id: number | string;
  readonly x: number;
  readonly z: number;
  readonly unitLevel: number;
  readonly category: EnemyAffixCategory;
}

export interface Sector2PackAffixAssignment {
  readonly id: number | string;
  readonly category: EnemyAffixCategory;
  readonly affixes: readonly EnemyAffixId[];
  readonly affixDefs: readonly EnemyAffixDef[];
  readonly strippedByAntiClump: boolean;
}

/**
 * Assigns Sector 2 zone-weighted 12-affix rolls across a pack while enforcing
 * spatial anti-clumping (`>= 8.0 m` common separation, `<= 2` per `10.0 m` cluster)
 * and the strict 0-affix Boss exemption.
 */
export function assignSector2PackAffixes(
  zoneId: Sector2ZoneId,
  spawns: readonly Sector2PackSpawnCandidate[],
  seed: number,
): Sector2PackAffixAssignment[] {
  const minSepSq = CAMPAIGN_AFFIX_MIN_SEPARATION_M * CAMPAIGN_AFFIX_MIN_SEPARATION_M;
  const clusterRadiusSq = CAMPAIGN_AFFIX_CLUSTER_RADIUS_M * CAMPAIGN_AFFIX_CLUSTER_RADIUS_M;

  const rolledList = spawns.map((spawn) =>
    rollSector2EnemyAffixes({
      seed,
      enemyId: spawn.id,
      zoneId,
      unitLevel: spawn.unitLevel,
      category: spawn.category,
    }),
  );

  const results: Sector2PackAffixAssignment[] = spawns.map((spawn) => ({
    id: spawn.id,
    category: spawn.category,
    affixes: [],
    affixDefs: [],
    strippedByAntiClump: false,
  }));

  const rareIndices: number[] = [];
  const commonIndices: number[] = [];
  for (let i = 0; i < spawns.length; i++) {
    const spawn = spawns[i];
    const rolled = rolledList[i];
    if (!spawn || !rolled || rolled.length === 0) continue;
    if (spawn.category === 'rare') {
      rareIndices.push(i);
    } else if (spawn.category === 'common') {
      commonIndices.push(i);
    }
  }

  interface AcceptedSpot {
    readonly x: number;
    readonly z: number;
    readonly category: EnemyAffixCategory;
    clusterCount: number;
  }

  const accepted: AcceptedSpot[] = [];

  for (const index of [...rareIndices, ...commonIndices]) {
    const spawn = spawns[index];
    const rolled = rolledList[index];
    if (!spawn || !rolled || rolled.length === 0) continue;

    const cx = Number.isFinite(spawn.x) ? spawn.x : 0;
    const cz = Number.isFinite(spawn.z) ? spawn.z : 0;
    const nearby: AcceptedSpot[] = [];
    let blocked = false;

    for (const existing of accepted) {
      const dx = cx - existing.x;
      const dz = cz - existing.z;
      const distSq = dx * dx + dz * dz;

      if (spawn.category === 'common' && existing.category === 'common' && distSq < minSepSq) {
        blocked = true;
        break;
      }

      if (distSq <= clusterRadiusSq) {
        if (existing.clusterCount >= CAMPAIGN_AFFIX_MAX_PER_CLUSTER) {
          blocked = true;
          break;
        }
        nearby.push(existing);
      }
    }

    if (!blocked && nearby.length >= CAMPAIGN_AFFIX_MAX_PER_CLUSTER) {
      blocked = true;
    }

    if (blocked) {
      results[index] = {
        id: spawn.id,
        category: spawn.category,
        affixes: [],
        affixDefs: [],
        strippedByAntiClump: true,
      };
      continue;
    }

    for (const n of nearby) {
      n.clusterCount += 1;
    }
    accepted.push({
      x: cx,
      z: cz,
      category: spawn.category,
      clusterCount: 1 + nearby.length,
    });

    results[index] = {
      id: spawn.id,
      category: spawn.category,
      affixes: rolled,
      affixDefs: rolled.map((id) => ENEMY_AFFIX_POOL[id]),
      strippedByAntiClump: false,
    };
  }

  return results;
}

// ============================================================================
// 3-Phase Foundry Zone Boss Profiles (0.8 s invuln + shockwave at 66%/33% HP)
// ============================================================================

export type Sector2ZoneBossId = 'monolith_arbiter' | 'copper_oxide_prime' | 'amber_manifold';
export type Sector2BossCanonicalId = Sector2ZoneBossId | 'cobalt_leviathan';
export type Sector2BossProgressId =
  'monolith_arbiter' | 'copper_oxide_king' | 'amber_hydra' | 'cobalt_leviathan';

export interface Sector2BossAliasEntry {
  readonly zoneId: Sector2ZoneId;
  readonly progressBossId: Sector2BossProgressId;
  readonly canonicalBossId: Sector2BossCanonicalId;
  readonly displayName: string;
  readonly aliases: readonly string[];
  readonly isCapstone: boolean;
  readonly glbPath: string;
}

export const SECTOR2_BOSS_ALIAS_TABLE: readonly Sector2BossAliasEntry[] = [
  {
    zoneId: 'sodium_lightbox',
    progressBossId: 'monolith_arbiter',
    canonicalBossId: 'monolith_arbiter',
    displayName: 'MONOLITH ARBITER',
    aliases: ['monolith_arbiter'],
    isCapstone: false,
    glbPath: '/assets/bosses/boss_02_cobalt_leviathan.glb',
  },
  {
    zoneId: 'ferrofluid_forge',
    progressBossId: 'copper_oxide_king',
    canonicalBossId: 'copper_oxide_prime',
    displayName: 'COPPER-OXIDE PRIME',
    aliases: ['copper_oxide_king', 'copper_oxide_prime'],
    isCapstone: false,
    glbPath: '/assets/bosses/boss_02_cobalt_leviathan.glb',
  },
  {
    zoneId: 'amber_dew',
    progressBossId: 'amber_hydra',
    canonicalBossId: 'amber_manifold',
    displayName: 'AMBER MANIFOLD',
    aliases: ['amber_hydra', 'amber_manifold'],
    isCapstone: false,
    glbPath: '/assets/bosses/boss_02_cobalt_leviathan.glb',
  },
  {
    zoneId: 'amber_dew',
    progressBossId: 'cobalt_leviathan',
    canonicalBossId: 'cobalt_leviathan',
    displayName: 'COBALT LEVIATHAN',
    aliases: ['cobalt_leviathan'],
    isCapstone: true,
    glbPath: '/assets/bosses/boss_02_cobalt_leviathan.glb',
  },
] as const;

const SECTOR2_BOSS_BY_KEY: Readonly<Record<string, Sector2BossAliasEntry>> = (() => {
  const map: Record<string, Sector2BossAliasEntry> = {};
  for (const entry of SECTOR2_BOSS_ALIAS_TABLE) {
    if (!entry.isCapstone) {
      map[entry.zoneId] = entry;
    }
    map[entry.progressBossId] = entry;
    map[entry.canonicalBossId] = entry;
    map[entry.displayName.toLowerCase()] = entry;
    for (const alias of entry.aliases) {
      map[alias.toLowerCase()] = entry;
    }
  }
  return map;
})();

/** Resolves any Sector 2 boss identifier, alias, display name, or zone id to its alias metadata. */
export function resolveSector2BossInfo(key: string): Sector2BossAliasEntry | undefined {
  return SECTOR2_BOSS_BY_KEY[key.trim().toLowerCase()];
}

/** Resolves a Sector 2 boss identifier or alias to its canonical Foundry boss ID. */
export function resolveSector2BossCanonicalId(key: string): Sector2BossCanonicalId | undefined {
  return resolveSector2BossInfo(key)?.canonicalBossId;
}

/** Resolves a Sector 2 boss identifier or alias to its Sector 2 progress boss ID. */
export function resolveSector2BossProgressId(key: string): Sector2BossProgressId | undefined {
  return resolveSector2BossInfo(key)?.progressBossId;
}

/** Resolves a Sector 2 boss identifier or alias to its owning Sector 2 zone ID. */
export function resolveSector2ZoneIdForBoss(key: string): Sector2ZoneId | undefined {
  return resolveSector2BossInfo(key)?.zoneId;
}

export type Sector2BossArenaHazard =
  'none' | 'sodium_arc_lanes' | 'ferro_surge_channels' | 'crucible_meltdown';

export interface Sector2ZoneBossPhaseProfile {
  readonly phase: BossPhase;
  readonly designation: string;
  readonly hpRatioUpper: number;
  readonly hpRatioLower: number;
  readonly invulnTicksOnEntry: 0 | typeof SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS;
  readonly invulnSecondsOnEntry: 0 | 0.8;
  readonly emitsShockwaveKnockback: boolean;
  readonly damageMultiplier: number;
  readonly speedMultiplier: number;
  readonly cadenceMultiplier: number;
  readonly patterns: readonly BossPatternId[];
  readonly foundrySignatures: readonly Act2BossPatternId[];
  readonly addSpawnCount: number;
  readonly addArchetype: Act2EnemyKind | null;
  readonly arenaHazard: Sector2BossArenaHazard;
}

export interface Sector2ZoneBossProfile {
  readonly zoneId: Sector2ZoneId;
  readonly bossId: Sector2ZoneBossId;
  readonly bossName: string;
  readonly archetype: BossArchetype;
  readonly baseKind: 'understudy';
  readonly canonicalZoneLevel: 7 | 9 | 11;
  readonly canonicalBossLevel: 10 | 12 | 14;
  readonly bossLevelDelta: typeof SECTOR2_BOSS_LEVEL_DELTA;
  readonly maxAffixes: 0;
  readonly baseHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly aggroRadius: number;
  readonly phase2ThresholdRatio: typeof BOSS_PHASE_THRESHOLDS.phase2MaxRatio;
  readonly phase3ThresholdRatio: typeof BOSS_PHASE_THRESHOLDS.phase3MaxRatio;
  readonly phaseShiftInvulnTicks: typeof SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS;
  readonly phaseShiftInvulnSeconds: number;
  readonly shockwaveRadiusMeters: number;
  readonly shockwaveKnockbackMeters: number;
  readonly ringAccentHex: number;
  readonly deathArchetype: 'cobalt_leviathan';
  readonly lootProfileId: 'sector2_zone_boss';
  readonly signatureRelicId: string;
  readonly phases: Readonly<Record<BossPhase, Sector2ZoneBossPhaseProfile>>;
}

export const SECTOR2_ZONE_BOSS_PROFILES: Readonly<Record<Sector2ZoneId, Sector2ZoneBossProfile>> = {
  sodium_lightbox: {
    zoneId: 'sodium_lightbox',
    bossId: 'monolith_arbiter',
    bossName: TILESET_ECOLOGIES.sodium_lightbox?.boss.name ?? 'MONOLITH ARBITER',
    archetype: TILESET_BOSS_ARCHETYPES.sodium_lightbox ?? 'cobalt_leviathan',
    baseKind: 'understudy',
    canonicalZoneLevel: 7,
    canonicalBossLevel: 10,
    bossLevelDelta: SECTOR2_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 960,
    baseDamage: 28,
    armor: 8,
    speed: 2.9,
    radius: 1.35,
    aggroRadius: 18,
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 7.4,
    shockwaveKnockbackMeters: 4.4,
    ringAccentHex: 0xffb347,
    deathArchetype: 'cobalt_leviathan',
    lootProfileId: 'sector2_zone_boss',
    signatureRelicId: 'sodium_arbiter_visor',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Sodium Collimator Sweep',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['piercing_lance', 'cleave_sweep'],
        foundrySignatures: ['sodium_beam_sweep', 'slag_cleave'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Arc-Ballast Overload',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.18,
        speedMultiplier: 1.12,
        cadenceMultiplier: 0.86,
        patterns: ['piercing_lance', 'halo_charge', 'cleave_sweep'],
        foundrySignatures: ['sodium_beam_sweep', 'ferrofluid_spike_ring', 'slag_cleave'],
        addSpawnCount: 2,
        addArchetype: 'sodium_arc_drone',
        arenaHazard: 'sodium_arc_lanes',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Crucible Vent Rupture',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.38,
        speedMultiplier: 1.24,
        cadenceMultiplier: 0.72,
        patterns: ['piercing_lance', 'halo_charge', 'cleave_sweep', 'ground_fissure'],
        foundrySignatures: ['sodium_beam_sweep', 'crucible_eruption', 'ferrofluid_spike_ring'],
        addSpawnCount: 2,
        addArchetype: 'foundry_smelter',
        arenaHazard: 'crucible_meltdown',
      },
    },
  },
  ferrofluid_forge: {
    zoneId: 'ferrofluid_forge',
    bossId: 'copper_oxide_prime',
    bossName: TILESET_ECOLOGIES.ferrofluid_forge?.boss.name ?? 'COPPER-OXIDE PRIME',
    archetype: TILESET_BOSS_ARCHETYPES.ferrofluid_forge ?? 'cobalt_leviathan',
    baseKind: 'understudy',
    canonicalZoneLevel: 9,
    canonicalBossLevel: 12,
    bossLevelDelta: SECTOR2_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 1180,
    baseDamage: 32,
    armor: 11,
    speed: 2.75,
    radius: 1.48,
    aggroRadius: 18,
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 7.8,
    shockwaveKnockbackMeters: 4.8,
    ringAccentHex: 0x18e0d0,
    deathArchetype: 'cobalt_leviathan',
    lootProfileId: 'sector2_zone_boss',
    signatureRelicId: 'copper_ferro_carapace',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Ferro-Coil Containment',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['cleave_sweep', 'halo_charge'],
        foundrySignatures: ['slag_cleave', 'ferrofluid_spike_ring'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Magnetic Basin Surge',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.22,
        speedMultiplier: 1.14,
        cadenceMultiplier: 0.84,
        patterns: ['halo_charge', 'cleave_sweep', 'ground_fissure'],
        foundrySignatures: ['magnetic_vortex_pull', 'ferrofluid_spike_ring', 'slag_cleave'],
        addSpawnCount: 2,
        addArchetype: 'ferrofluid_hound',
        arenaHazard: 'ferro_surge_channels',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Cobalt Stator Meltdown',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.44,
        speedMultiplier: 1.28,
        cadenceMultiplier: 0.7,
        patterns: ['halo_charge', 'ground_fissure', 'cleave_sweep', 'piercing_lance'],
        foundrySignatures: ['cobalt_orbital_barrage', 'magnetic_vortex_pull', 'crucible_eruption'],
        addSpawnCount: 3,
        addArchetype: 'ferrofluid_hound',
        arenaHazard: 'crucible_meltdown',
      },
    },
  },
  amber_dew: {
    zoneId: 'amber_dew',
    bossId: 'amber_manifold',
    bossName: TILESET_ECOLOGIES.amber_dew?.boss.name ?? 'AMBER MANIFOLD',
    archetype: TILESET_BOSS_ARCHETYPES.amber_dew ?? 'cobalt_leviathan',
    baseKind: 'understudy',
    canonicalZoneLevel: 11,
    canonicalBossLevel: 14,
    bossLevelDelta: SECTOR2_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 1360,
    baseDamage: 35,
    armor: 12,
    speed: 3.15,
    radius: 1.52,
    aggroRadius: 19,
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 8.2,
    shockwaveKnockbackMeters: 5.0,
    ringAccentHex: 0xff5a1f,
    deathArchetype: 'cobalt_leviathan',
    lootProfileId: 'sector2_zone_boss',
    signatureRelicId: 'amber_crucible_lanyard',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Condenser Manifold Lock',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['ground_fissure', 'piercing_lance'],
        foundrySignatures: ['crucible_eruption', 'sodium_beam_sweep'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Thermal-Magnetic Resonance',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.24,
        speedMultiplier: 1.16,
        cadenceMultiplier: 0.82,
        patterns: ['ground_fissure', 'halo_charge', 'piercing_lance'],
        foundrySignatures: ['crucible_eruption', 'ferrofluid_spike_ring', 'magnetic_vortex_pull'],
        addSpawnCount: 2,
        addArchetype: 'foundry_smelter',
        arenaHazard: 'ferro_surge_channels',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Plenum Pressure Criticality',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.48,
        speedMultiplier: 1.3,
        cadenceMultiplier: 0.68,
        patterns: ['ground_fissure', 'halo_charge', 'piercing_lance', 'cleave_sweep'],
        foundrySignatures: ['cobalt_orbital_barrage', 'crucible_eruption', 'sodium_beam_sweep'],
        addSpawnCount: 3,
        addArchetype: 'sodium_arc_drone',
        arenaHazard: 'crucible_meltdown',
      },
    },
  },
};

export function resolveSector2BossPhase(hp: number, maxHp: number): BossPhase {
  if (!Number.isFinite(maxHp) || maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio <= BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 3;
  if (ratio <= BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 2;
  return 1;
}

export interface Sector2BossPhaseShiftEvaluation {
  readonly zoneId: Sector2ZoneId;
  readonly bossId: Sector2ZoneBossId;
  readonly bossName: string;
  readonly previousPhase: BossPhase;
  readonly nextPhase: BossPhase;
  readonly transitioned: boolean;
  readonly invulnTicks: number;
  readonly invulnSeconds: number;
  readonly shockwaveTriggered: boolean;
  readonly shockwaveRadiusMeters: number;
  readonly shockwaveKnockbackMeters: number;
  readonly ringAccentHex: number;
  readonly arenaHazard: Sector2BossArenaHazard;
  readonly addSpawnCount: number;
  readonly addArchetype: Act2EnemyKind | null;
}

/**
 * Evaluates a Sector 2 Zone Boss HP transition against the 66% and 33% thresholds.
 * Crossing either boundary triggers a 48-tick (0.8 s) invulnerability window and
 * radial shockwave knockback impulse.
 */
export function evaluateSector2BossPhaseShift(
  zoneId: Sector2ZoneId,
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Sector2BossPhaseShiftEvaluation {
  const profile = SECTOR2_ZONE_BOSS_PROFILES[zoneId];
  const previousPhase = resolveSector2BossPhase(prevHp, maxHp);
  const nextPhase = resolveSector2BossPhase(nextHp, maxHp);
  const transitioned = nextHp > 0 && nextPhase > previousPhase;
  const phaseSpec = profile.phases[nextPhase];

  return {
    zoneId,
    bossId: profile.bossId,
    bossName: profile.bossName,
    previousPhase,
    nextPhase,
    transitioned,
    invulnTicks: transitioned ? phaseSpec.invulnTicksOnEntry : 0,
    invulnSeconds: transitioned ? phaseSpec.invulnSecondsOnEntry : 0,
    shockwaveTriggered: transitioned && phaseSpec.emitsShockwaveKnockback,
    shockwaveRadiusMeters: transitioned ? profile.shockwaveRadiusMeters : 0,
    shockwaveKnockbackMeters: transitioned ? profile.shockwaveKnockbackMeters : 0,
    ringAccentHex: profile.ringAccentHex,
    arenaHazard: phaseSpec.arenaHazard,
    addSpawnCount: transitioned ? phaseSpec.addSpawnCount : 0,
    addArchetype: transitioned ? phaseSpec.addArchetype : null,
  };
}

export interface Sector2BossSpawnSpec {
  readonly zoneId: Sector2ZoneId;
  readonly bossId: Sector2ZoneBossId;
  readonly bossName: string;
  readonly archetype: BossArchetype;
  readonly baseKind: 'understudy';
  readonly spawnLevel: number;
  readonly frozenAtSpawn: true;
  readonly affixes: readonly EnemyAffixId[];
  readonly maxHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly deathArchetype: 'cobalt_leviathan';
  readonly signatureRelicId: string;
}

/**
 * Builds a complete spawn spec for a Sector 2 Zone Boss:
 * - Spawn level strictly equals `activeLevel + 3` (`playerLevel + 3` when dynamicScaling is enabled).
 * - Affixes strictly `[]` (0-affix Boss exemption).
 */
export function createSector2BossSpawnSpec(
  zoneId: Sector2ZoneId,
  options: ResolveSector2ActiveLevelOptions = {},
): Sector2BossSpawnSpec {
  const profile = SECTOR2_ZONE_BOSS_PROFILES[zoneId];
  const activeLevel = resolveSector2ActiveLevel(zoneId, options);
  const spawnLevel = resolveSector2BossSpawnLevel(activeLevel);
  const levelScale = 1 + 0.14 * (spawnLevel - 1);

  return {
    zoneId,
    bossId: profile.bossId,
    bossName: profile.bossName,
    archetype: profile.archetype,
    baseKind: 'understudy',
    spawnLevel,
    frozenAtSpawn: true,
    affixes: [],
    maxHp: Math.round(profile.baseHp * levelScale),
    baseDamage: Math.round(profile.baseDamage * levelScale),
    armor: profile.armor,
    speed: profile.speed,
    radius: profile.radius,
    deathArchetype: profile.deathArchetype,
    signatureRelicId: profile.signatureRelicId,
  };
}

// ============================================================================
// Foundry Death Choreography & Loot Drop Mappings
// ============================================================================

export type Sector2BossDeathArchetype = 'cobalt_leviathan';

export type Sector2RareDeathVariant =
  'sheared_scanline_collapse' | 'filigree_ink_unravel' | 'capacitor_arc_shortout' | 'thermal_slag_meltdown';

export type Sector2FloorResiduePaint = 'CRIMSON' | 'AMBER' | 'CYAN' | 'FOAM';

export interface Sector2DeathChoreographySpec {
  readonly bossArchetype: Sector2BossDeathArchetype;
  readonly bossDurationSeconds: 2.25;
  readonly bossEmissiveHex: 0x18e0d0;
  readonly bossFoleyPrefix: 'boss_death_cobalt';
  readonly bossShockwaveMaxM: 4.8;
  readonly bossStainMaxM: 2.9;
  readonly rareVariantByBaseKind: Readonly<Record<Exclude<EnemyKind, 'understudy'>, Sector2RareDeathVariant>>;
  readonly rareVariantByFoundryArchetype: Readonly<Record<Act2EnemyKind, Sector2RareDeathVariant>>;
  readonly rareDurationSeconds: Readonly<Record<Sector2RareDeathVariant, number>>;
  readonly commonDissolveFoamSteps: 300;
  readonly commonResiduePaintByZone: Readonly<Record<Sector2ZoneId, Sector2FloorResiduePaint>>;
}

export const SECTOR2_DEATH_CHOREOGRAPHY: Sector2DeathChoreographySpec = {
  bossArchetype: 'cobalt_leviathan',
  bossDurationSeconds: 2.25,
  bossEmissiveHex: 0x18e0d0,
  bossFoleyPrefix: 'boss_death_cobalt',
  bossShockwaveMaxM: 4.8,
  bossStainMaxM: 2.9,
  rareVariantByBaseKind: {
    runner: 'sheared_scanline_collapse',
    heretic: 'filigree_ink_unravel',
    drone: 'capacitor_arc_shortout',
    enforcer: 'thermal_slag_meltdown',
    standin: 'sheared_scanline_collapse',
  },
  rareVariantByFoundryArchetype: {
    foundry_smelter: 'thermal_slag_meltdown',
    ferrofluid_hound: 'sheared_scanline_collapse',
    sodium_arc_drone: 'capacitor_arc_shortout',
    slag_brute: 'thermal_slag_meltdown',
  },
  rareDurationSeconds: {
    sheared_scanline_collapse: 0.56,
    filigree_ink_unravel: 0.66,
    capacitor_arc_shortout: 0.52,
    thermal_slag_meltdown: 0.7,
  },
  commonDissolveFoamSteps: 300,
  commonResiduePaintByZone: {
    sodium_lightbox: 'AMBER',
    ferrofluid_forge: 'CYAN',
    amber_dew: 'CRIMSON',
  },
};

export interface Sector2ResolvedDeathChoreography {
  readonly category: EnemyAffixCategory;
  readonly bossArchetype: Sector2BossDeathArchetype | null;
  readonly rareVariant: Sector2RareDeathVariant | null;
  readonly durationSeconds: number;
  readonly foamDissolveSteps: number;
  readonly residuePaint: Sector2FloorResiduePaint;
  readonly foleyPrefix: string;
}

export function resolveSector2DeathChoreography(input: {
  readonly category: EnemyAffixCategory;
  readonly zoneId: Sector2ZoneId;
  readonly foundryArchetype?: Act2EnemyKind;
  readonly baseKind?: EnemyKind;
}): Sector2ResolvedDeathChoreography {
  const residuePaint = SECTOR2_DEATH_CHOREOGRAPHY.commonResiduePaintByZone[input.zoneId];

  if (input.category === 'boss') {
    return {
      category: 'boss',
      bossArchetype: SECTOR2_DEATH_CHOREOGRAPHY.bossArchetype,
      rareVariant: null,
      durationSeconds: SECTOR2_DEATH_CHOREOGRAPHY.bossDurationSeconds,
      foamDissolveSteps: SECTOR2_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
      residuePaint,
      foleyPrefix: SECTOR2_DEATH_CHOREOGRAPHY.bossFoleyPrefix,
    };
  }

  if (input.category === 'rare') {
    const rareVariant: Sector2RareDeathVariant = input.foundryArchetype
      ? SECTOR2_DEATH_CHOREOGRAPHY.rareVariantByFoundryArchetype[input.foundryArchetype]
      : input.baseKind && input.baseKind !== 'understudy'
        ? SECTOR2_DEATH_CHOREOGRAPHY.rareVariantByBaseKind[input.baseKind]
        : 'thermal_slag_meltdown';

    return {
      category: 'rare',
      bossArchetype: null,
      rareVariant,
      durationSeconds: SECTOR2_DEATH_CHOREOGRAPHY.rareDurationSeconds[rareVariant],
      foamDissolveSteps: SECTOR2_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
      residuePaint,
      foleyPrefix: `rare_death_${rareVariant}`,
    };
  }

  return {
    category: 'common',
    bossArchetype: null,
    rareVariant: null,
    durationSeconds: 0.35,
    foamDissolveSteps: SECTOR2_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
    residuePaint,
    foleyPrefix: 'common_dissolve_foam',
  };
}

export interface Sector2ZoneLootMapping {
  readonly zoneId: Sector2ZoneId;
  readonly canonicalZoneLevel: 7 | 9 | 11;
  readonly canonicalBossLevel: 10 | 12 | 14;
  readonly maxEligibleTierAtZoneEntry: Tier;
  readonly maxEligibleTierAtBossSpawn: Tier;
  readonly bossSignatureRelicId: string;
  readonly capstoneRelicId: string;
  readonly rewardProfileByCategory: Readonly<Record<EnemyAffixCategory, Act2RewardProfileId>>;
}

const CAPSTONE_RELIC_ID =
  ACT2_TIER4_RELIC_CATALOG.find((r) => r.sourceBossId === 'cobalt_leviathan')?.id ??
  'cobalt_leviathan_polearm';

export const SECTOR2_LOOT_MAPPINGS: Readonly<Record<Sector2ZoneId, Sector2ZoneLootMapping>> = {
  sodium_lightbox: {
    zoneId: 'sodium_lightbox',
    canonicalZoneLevel: 7,
    canonicalBossLevel: 10,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(7),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(10),
    bossSignatureRelicId: 'sodium_arbiter_visor',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act2_common',
      rare: 'act2_elite',
      boss: 'act2_zone_boss',
    },
  },
  ferrofluid_forge: {
    zoneId: 'ferrofluid_forge',
    canonicalZoneLevel: 9,
    canonicalBossLevel: 12,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(9),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(12),
    bossSignatureRelicId: 'copper_ferro_carapace',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act2_common',
      rare: 'act2_elite',
      boss: 'act2_zone_boss',
    },
  },
  amber_dew: {
    zoneId: 'amber_dew',
    canonicalZoneLevel: 11,
    canonicalBossLevel: 14,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(11),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(14),
    bossSignatureRelicId: 'amber_crucible_lanyard',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act2_common',
      rare: 'act2_elite',
      boss: 'act2_zone_boss',
    },
  },
};

export interface RollSector2LootInput {
  readonly seed: number;
  readonly zoneId: Sector2ZoneId;
  readonly category: EnemyAffixCategory;
  readonly unitLevel: number;
  readonly floorIndex?: number;
  readonly friction?: number;
}

export interface Sector2LootItemDrop {
  readonly tier: Tier;
  readonly relicId: string | null;
}

export interface Sector2LootOutcome {
  readonly zoneId: Sector2ZoneId;
  readonly category: EnemyAffixCategory;
  readonly rewardProfileId: Act2RewardProfileId;
  readonly maxEligibleTier: Tier;
  readonly items: readonly Sector2LootItemDrop[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

/**
 * Deterministically rolls Sector 2 Foundry loot metadata respecting canonical rarity unlock
 * levels (Tier 3 Rare unlocked at Lv 6, Tier 4 Epic unlocked at Lv 12) and Zone Boss signature hardware.
 */
export function rollSector2ZoneLoot(input: RollSector2LootInput): Sector2LootOutcome {
  const mapping = SECTOR2_LOOT_MAPPINGS[input.zoneId];
  const rewardProfileId = mapping.rewardProfileByCategory[input.category];
  const profile = ACT2_REWARD_PROFILES[rewardProfileId];
  const rng = createRng(
    deriveSeed(input.seed, `s2_loot:${input.zoneId}:${input.category}:${input.unitLevel}`),
  );
  const maxEligibleTier = maxEligibleTierForLevel(input.unitLevel);

  const dynamicSource = input.category === 'boss' ? 'boss' : input.category === 'rare' ? 'elite' : 'mob';

  const rollCappedTier = (minFloorTier: Tier): Tier => {
    const rolled = rollDynamicRarity(rng, {
      characterLevel: input.unitLevel,
      source: dynamicSource,
      floorIndex: input.floorIndex ?? 1,
      friction: input.friction ?? 0,
    });
    const clamped = Math.min(maxEligibleTier, Math.max(minFloorTier, rolled)) as Tier;
    return Math.min(maxEligibleTier, clamped) as Tier;
  };

  const items: Sector2LootItemDrop[] = [];
  const minFloorTier: Tier = input.category === 'boss' ? (Math.min(3, maxEligibleTier) as Tier) : 1;

  for (let i = 0; i < profile.guaranteedItemCount; i++) {
    const tier = rollCappedTier(minFloorTier);
    const relicId =
      input.category === 'boss' && i === 0 && maxEligibleTier >= 4 ? mapping.bossSignatureRelicId : null;
    items.push({ tier, relicId });
  }

  if (rng.chance(profile.bonusItemChance)) {
    const tier = rollCappedTier(minFloorTier);
    const relicId =
      input.category === 'boss' && tier >= 4 && !items.some((it) => it.relicId !== null)
        ? mapping.bossSignatureRelicId
        : null;
    items.push({ tier, relicId });
  }

  const scrip = rng.int(profile.scripMin, profile.scripMax);
  const tape = rng.int(profile.tapeMin, profile.tapeMax);
  const redactions = rng.chance(profile.redactionChance) ? 1 : 0;

  return {
    zoneId: input.zoneId,
    category: input.category,
    rewardProfileId,
    maxEligibleTier,
    items,
    scrip,
    tape,
    redactions,
  };
}

// ============================================================================
// Deterministic Sector 2 Pack Builder (Ecology + Levels + Affixes + Death/Loot)
// ============================================================================

export interface BuildSector2PackInput {
  readonly seed: number;
  readonly zoneId: Sector2ZoneId;
  readonly floorIndex: number;
  readonly packIndex?: number;
  readonly originX?: number;
  readonly originZ?: number;
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface Sector2PackMemberSpec {
  readonly memberId: string;
  readonly species: SpeciesSpec;
  readonly foundryArchetype: Act2EnemyKind;
  readonly baseKind: Exclude<EnemyKind, 'understudy'>;
  readonly tier: Exclude<ScaleTier, 'boss'>;
  readonly category: Exclude<EnemyAffixCategory, 'boss'>;
  readonly spawnLevel: number;
  readonly frozenAtSpawn: true;
  readonly x: number;
  readonly z: number;
  readonly affixes: readonly EnemyAffixId[];
  readonly strippedByAntiClump: boolean;
  readonly deathChoreography: Sector2ResolvedDeathChoreography;
}

export interface Sector2GeneratedPack {
  readonly zoneId: Sector2ZoneId;
  readonly floorIndex: number;
  readonly packIndex: number;
  readonly activeZoneLevel: number;
  readonly members: readonly Sector2PackMemberSpec[];
}

/**
 * Deterministically builds a Sector 2 Zone enemy pack combining:
 * - Regional tileset ecology species (`Scanline_*` / `Ferro_*` / `Spore_*`)
 * - Foundry tactical archetype bridge (`foundry_smelter`, `ferrofluid_hound`, `sodium_arc_drone`, `slag_brute`)
 * - Canonical zone level + frozen `-2..+2` variance
 * - Level-appropriate 12-affix rolls (Rare Lv 10+ unlock) with spatial anti-clumping
 * - Foundry death choreography metadata
 */
export function buildSector2ZonePack(input: BuildSector2PackInput): Sector2GeneratedPack {
  const roster = SECTOR2_ZONE_ECOLOGIES[input.zoneId];
  const floorIndex = Math.max(1, Math.floor(input.floorIndex));
  const packIndex = Math.max(0, Math.floor(input.packIndex ?? 0));
  const activeZoneLevel = resolveSector2ActiveLevel(input.zoneId, {
    dynamicScaling: input.dynamicScaling,
    playerLevel: input.playerLevel,
  });

  const rng = createRng(deriveSeed(input.seed, `s2_pack:${input.zoneId}:f${floorIndex}:p${packIndex}`));
  const packSize = rng.int(roster.packSizeRange[0], roster.packSizeRange[1]);
  const originX = input.originX ?? 0;
  const originZ = input.originZ ?? 0;
  const hasEliteLeader = rng.chance(roster.eliteLeaderChance);

  const pickWeightedTier = (): Exclude<ScaleTier, 'boss'> => {
    const entries: { tier: Exclude<ScaleTier, 'boss'>; weight: number }[] = [
      { tier: 'swarm', weight: roster.tierWeights.swarm },
      { tier: 'core', weight: roster.tierWeights.core },
      { tier: 'heavy', weight: roster.tierWeights.heavy },
      { tier: 'elite', weight: roster.tierWeights.elite },
    ];
    return rng.weighted(entries, (e) => e.weight).tier;
  };

  const preMembers: {
    memberId: string;
    species: SpeciesSpec;
    foundryArchetype: Act2EnemyKind;
    baseKind: Exclude<EnemyKind, 'understudy'>;
    tier: Exclude<ScaleTier, 'boss'>;
    category: Exclude<EnemyAffixCategory, 'boss'>;
    spawnLevel: number;
    x: number;
    z: number;
  }[] = [];

  for (let i = 0; i < packSize; i++) {
    const tier: Exclude<ScaleTier, 'boss'> = i === 0 && hasEliteLeader ? 'elite' : pickWeightedTier();
    const pool = roster.ecology[tier];
    const species = rng.pick(pool);
    const foundryArchetype = resolveFoundryArchetypeForSpecies(species);
    const baseKind = (species.baseKind === 'understudy' ? 'enforcer' : species.baseKind) as Exclude<
      EnemyKind,
      'understudy'
    >;
    const category: Exclude<EnemyAffixCategory, 'boss'> = tier === 'elite' ? 'rare' : 'common';
    const memberId = `${input.zoneId}:f${floorIndex}:p${packIndex}:m${i}`;

    const levelRoll = rollEnemySpawnLevel({
      seed: input.seed,
      zoneId: input.zoneId,
      floorIndex,
      enemyId: memberId,
      characterLevel: activeZoneLevel,
      role: scaleTierToLevelRole(tier),
    });

    const angle = rng.range(0, Math.PI * 2);
    const dist = i === 0 ? 0 : rng.range(1.2, 5.5);
    const x = Number((originX + Math.cos(angle) * dist).toFixed(3));
    const z = Number((originZ + Math.sin(angle) * dist).toFixed(3));

    preMembers.push({
      memberId,
      species,
      foundryArchetype,
      baseKind,
      tier,
      category,
      spawnLevel: levelRoll.level,
      x,
      z,
    });
  }

  const affixAssignments = assignSector2PackAffixes(
    input.zoneId,
    preMembers.map((m) => ({
      id: m.memberId,
      x: m.x,
      z: m.z,
      unitLevel: m.spawnLevel,
      category: m.category,
    })),
    input.seed,
  );

  const members: Sector2PackMemberSpec[] = preMembers.map((m, idx) => {
    const assigned = affixAssignments[idx];
    return {
      memberId: m.memberId,
      species: m.species,
      foundryArchetype: m.foundryArchetype,
      baseKind: m.baseKind,
      tier: m.tier,
      category: m.category,
      spawnLevel: m.spawnLevel,
      frozenAtSpawn: true,
      x: m.x,
      z: m.z,
      affixes: assigned?.affixes ?? [],
      strippedByAntiClump: assigned?.strippedByAntiClump ?? false,
      deathChoreography: resolveSector2DeathChoreography({
        category: m.category,
        zoneId: input.zoneId,
        foundryArchetype: m.foundryArchetype,
        baseKind: m.baseKind,
      }),
    };
  });

  return {
    zoneId: input.zoneId,
    floorIndex,
    packIndex,
    activeZoneLevel,
    members,
  };
}
