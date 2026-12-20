/**
 * Pure simulation Sector III (Gallery & Optic) Enemy Ecology,
 * 3-Phase Gallery Zone Boss Profiles (0.8 s invulnerability + shockwave knockback at 66%/33% HP),
 * Level-Appropriate 12-Affix Pools (0-affix Boss exemption, Lv 10+ Rare affix active),
 * Overlay Nameplate Energy/Shield Metadata, and Gallery Loot & Death Choreography Mappings.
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
  ACT3_ENEMY_ROSTER,
  ACT3_RELIC_CATALOG,
  ACT3_REWARD_PROFILES,
  type Act3BossPatternId,
  type Act3EnemyArchetypeDef,
  type Act3EnemyKind,
  type Act3RewardProfileId,
  type Act3ZoneBossId,
} from './act3GalleryRoster';
import {
  type BossArchetype,
  type ScaleTier,
  type SpeciesSpec,
  TILESET_BOSS_ARCHETYPES,
  TILESET_ECOLOGIES,
  type TilesetEcology,
} from './ecology';

export const SECTOR3_ID = 3 as const;
export const SECTOR3_CODE = 'III' as const;
export const SECTOR3_NAME = 'SECTOR III — GALLERY & OPTIC' as const;
export const SECTOR3_HUB_ID = 'hub_gallery' as const;

export const SECTOR3_ZONE_IDS = ['bloom_gallery', 'triptych_monolith', 'polarized_prism'] as const;
export type Sector3ZoneId = (typeof SECTOR3_ZONE_IDS)[number];

export const SECTOR3_STEP_SECONDS = 1 / 60;

/** 0.8 s at 60 Hz fixed simulation rate. */
export const SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS = 48;
export const SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS =
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS * SECTOR3_STEP_SECONDS;

export const SECTOR3_BOSS_PHASE_THRESHOLDS = BOSS_PHASE_THRESHOLDS;
export const SECTOR3_BOSS_LEVEL_DELTA = BOSS_LEVEL_DELTA;

/** Campaign milestone constants from `docs/engineering/campaign-zone-level-table.md`. */
export const SECTOR3_RARE_AFFIX_UNLOCK_LEVEL = 10;
export const SECTOR3_EPIC_DROP_UNLOCK_LEVEL = 12;
export const SECTOR3_KEYSTONE_UNLOCK_LEVEL = 16;
export const SECTOR3_LEGENDARY_DROP_UNLOCK_LEVEL = 18;

export type Sector3ZoneHazardSignature =
  'uv_aperture_bloom' | 'triptych_laser_corridor' | 'polarized_beam_grid';

export interface Sector3ZoneProgressionSpec {
  readonly zoneNumber: 7 | 8 | 9;
  readonly zoneId: Sector3ZoneId;
  readonly label: string;
  readonly hubId: typeof SECTOR3_HUB_ID;
  readonly floorRange: readonly [3, 5];
  readonly fixedZoneLevel: 13 | 15 | 17;
  readonly expectedExitLevelRange: readonly [number, number];
  readonly canonicalBossLevel: 16 | 18 | 20;
  readonly bossName: string;
  readonly rareAffixesActiveAtZoneEntry: true;
  readonly epicDropsActiveAtZoneEntry: true;
  readonly legendaryDropUnlockInZone: boolean;
  readonly hazardSignature: Sector3ZoneHazardSignature;
}

export const SECTOR3_ZONE_LEVEL_TABLE: Readonly<Record<Sector3ZoneId, Sector3ZoneProgressionSpec>> = {
  bloom_gallery: {
    zoneNumber: 7,
    zoneId: 'bloom_gallery',
    label: 'BLOOM GALLERY',
    hubId: SECTOR3_HUB_ID,
    floorRange: [3, 5],
    fixedZoneLevel: 13,
    expectedExitLevelRange: [14, 15],
    canonicalBossLevel: 16,
    bossName: 'ULTRAVIOLET CHOREOGRAPHER',
    rareAffixesActiveAtZoneEntry: true,
    epicDropsActiveAtZoneEntry: true,
    legendaryDropUnlockInZone: false,
    hazardSignature: 'uv_aperture_bloom',
  },
  triptych_monolith: {
    zoneNumber: 8,
    zoneId: 'triptych_monolith',
    label: 'TRIPTYCH MONOLITH',
    hubId: SECTOR3_HUB_ID,
    floorRange: [3, 5],
    fixedZoneLevel: 15,
    expectedExitLevelRange: [16, 17],
    canonicalBossLevel: 18,
    bossName: 'THE THREE-PANEL WARDEN',
    rareAffixesActiveAtZoneEntry: true,
    epicDropsActiveAtZoneEntry: true,
    legendaryDropUnlockInZone: true,
    hazardSignature: 'triptych_laser_corridor',
  },
  polarized_prism: {
    zoneNumber: 9,
    zoneId: 'polarized_prism',
    label: 'POLARIZED PRISM',
    hubId: SECTOR3_HUB_ID,
    floorRange: [3, 5],
    fixedZoneLevel: 17,
    expectedExitLevelRange: [18, 18],
    canonicalBossLevel: 20,
    bossName: 'RUBY CHEVRON PRIME',
    rareAffixesActiveAtZoneEntry: true,
    epicDropsActiveAtZoneEntry: true,
    legendaryDropUnlockInZone: true,
    hazardSignature: 'polarized_beam_grid',
  },
};

export function isSector3ZoneId(value: string | undefined | null): value is Sector3ZoneId {
  return value === 'bloom_gallery' || value === 'triptych_monolith' || value === 'polarized_prism';
}

export interface ResolveSector3ActiveLevelOptions {
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

/**
 * Resolves the active level for a Sector 3 Zone.
 * - Initial campaign pass (`dynamicScaling` false): uses canonical fixed zone level (`13 | 15 | 17`).
 * - Post-15-zones dynamic scaling (`dynamicScaling` true): scales to `playerLevel` (clamped >= 1).
 */
export function resolveSector3ActiveLevel(
  zoneId: Sector3ZoneId,
  options: ResolveSector3ActiveLevelOptions = {},
): number {
  if (options.dynamicScaling && options.playerLevel !== undefined && Number.isFinite(options.playerLevel)) {
    return Math.max(1, Math.floor(options.playerLevel));
  }
  return SECTOR3_ZONE_LEVEL_TABLE[zoneId].fixedZoneLevel;
}

/**
 * Resolves Sector 3 Boss spawn level (`activeLevel + 3` / `playerLevel + 3`).
 */
export function resolveSector3BossSpawnLevel(baseLevel: number): number {
  const safeBase = Number.isFinite(baseLevel) ? Math.max(1, Math.floor(baseLevel)) : 1;
  return safeBase + SECTOR3_BOSS_LEVEL_DELTA;
}

// ============================================================================
// Sector 3 Gallery Enemy Ecology, Attack Roles & Nameplate Energy Metadata
// ============================================================================

export type Sector3AttackRole = 'melee' | 'ranged_optic' | 'flanker' | 'suppressor' | 'elite';

export type Sector3GalleryUnitRole =
  'refractive_suppressor' | 'prism_optic_projector' | 'optic_flanker' | 'monolith_melee_warden';

export interface Sector3NameplateEnergyMeta {
  readonly hasEnergyShield: boolean;
  readonly shieldRatio: number;
  readonly shieldColorHex: string;
  readonly energyBarLabel: string;
  readonly shieldRegenDelayTicks: number;
  readonly shieldRegenPerSecondRatio: number;
}

export interface Sector3ResolvedNameplateEnergy extends Sector3NameplateEnergyMeta {
  readonly maxShield: number;
}

export interface Sector3GalleryArchetypeBridge {
  readonly archetypeId: Act3EnemyKind;
  readonly baseKind: Exclude<EnemyKind, 'understudy'>;
  readonly galleryRole: Sector3GalleryUnitRole;
  readonly attackRole: Exclude<Sector3AttackRole, 'elite'>;
  readonly silhouette: string;
  readonly nameplateEnergy: Sector3NameplateEnergyMeta;
  readonly rareDeathVariant: Sector3RareDeathVariant;
  readonly stats: Act3EnemyArchetypeDef;
}

export const SECTOR3_GALLERY_ARCHETYPES: Readonly<Record<Act3EnemyKind, Sector3GalleryArchetypeBridge>> = {
  refractive_sentinel: {
    archetypeId: 'refractive_sentinel',
    baseKind: 'heretic',
    galleryRole: 'refractive_suppressor',
    attackRole: 'suppressor',
    silhouette: ACT3_ENEMY_ROSTER.refractive_sentinel.silhouette,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.35,
      shieldColorHex: '#18e0d0',
      energyBarLabel: 'REFRACTIVE SHIELD',
      shieldRegenDelayTicks: 180,
      shieldRegenPerSecondRatio: 0.14,
    },
    rareDeathVariant: 'prism_refraction_shatter',
    stats: ACT3_ENEMY_ROSTER.refractive_sentinel,
  },
  prism_caster: {
    archetypeId: 'prism_caster',
    baseKind: 'drone',
    galleryRole: 'prism_optic_projector',
    attackRole: 'ranged_optic',
    silhouette: ACT3_ENEMY_ROSTER.prism_caster.silhouette,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.3,
      shieldColorHex: '#7a3cff',
      energyBarLabel: 'PRISM CAPACITOR',
      shieldRegenDelayTicks: 150,
      shieldRegenPerSecondRatio: 0.16,
    },
    rareDeathVariant: 'capacitor_arc_shortout',
    stats: ACT3_ENEMY_ROSTER.prism_caster,
  },
  optic_stalker: {
    archetypeId: 'optic_stalker',
    baseKind: 'runner',
    galleryRole: 'optic_flanker',
    attackRole: 'flanker',
    silhouette: ACT3_ENEMY_ROSTER.optic_stalker.silhouette,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.2,
      shieldColorHex: '#ff2e88',
      energyBarLabel: 'CLOAK CELL',
      shieldRegenDelayTicks: 120,
      shieldRegenPerSecondRatio: 0.2,
    },
    rareDeathVariant: 'sheared_scanline_collapse',
    stats: ACT3_ENEMY_ROSTER.optic_stalker,
  },
  monolith_warden: {
    archetypeId: 'monolith_warden',
    baseKind: 'enforcer',
    galleryRole: 'monolith_melee_warden',
    attackRole: 'melee',
    silhouette: ACT3_ENEMY_ROSTER.monolith_warden.silhouette,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.45,
      shieldColorHex: '#e2e8f0',
      energyBarLabel: 'MONOLITH BARRIER',
      shieldRegenDelayTicks: 210,
      shieldRegenPerSecondRatio: 0.12,
    },
    rareDeathVariant: 'filigree_ink_unravel',
    stats: ACT3_ENEMY_ROSTER.monolith_warden,
  },
};

export interface Sector3ZonePackRoster {
  readonly zoneId: Sector3ZoneId;
  readonly tilesetPrefix: 'Bloom' | 'Triptych' | 'Prism';
  readonly ecology: TilesetEcology;
  readonly packTotalRange: readonly [number, number];
  readonly packSizeRange: readonly [number, number];
  readonly eliteLeaderChance: number;
  readonly tierWeights: Readonly<Record<Exclude<ScaleTier, 'boss'>, number>>;
  readonly galleryArchetypeWeights: Readonly<Record<Act3EnemyKind, number>>;
  readonly zoneAccentHex: string;
}

function requireTilesetEcology(zoneId: Sector3ZoneId): TilesetEcology {
  const eco = TILESET_ECOLOGIES[zoneId];
  if (!eco) {
    throw new Error(`Missing TilesetEcology for Sector 3 zone: ${zoneId}`);
  }
  return eco;
}

export const SECTOR3_ZONE_ECOLOGIES: Readonly<Record<Sector3ZoneId, Sector3ZonePackRoster>> = {
  bloom_gallery: {
    zoneId: 'bloom_gallery',
    tilesetPrefix: 'Bloom',
    ecology: requireTilesetEcology('bloom_gallery'),
    packTotalRange: [260, 315],
    packSizeRange: [7, 13],
    eliteLeaderChance: 0.3,
    tierWeights: {
      swarm: 24,
      core: 46,
      heavy: 18,
      elite: 12,
    },
    galleryArchetypeWeights: {
      prism_caster: 34,
      optic_stalker: 28,
      refractive_sentinel: 22,
      monolith_warden: 16,
    },
    zoneAccentHex: '#c084fc',
  },
  triptych_monolith: {
    zoneId: 'triptych_monolith',
    tilesetPrefix: 'Triptych',
    ecology: requireTilesetEcology('triptych_monolith'),
    packTotalRange: [275, 330],
    packSizeRange: [8, 13],
    eliteLeaderChance: 0.34,
    tierWeights: {
      swarm: 20,
      core: 44,
      heavy: 22,
      elite: 14,
    },
    galleryArchetypeWeights: {
      monolith_warden: 34,
      refractive_sentinel: 28,
      prism_caster: 20,
      optic_stalker: 18,
    },
    zoneAccentHex: '#e2e8f0',
  },
  polarized_prism: {
    zoneId: 'polarized_prism',
    tilesetPrefix: 'Prism',
    ecology: requireTilesetEcology('polarized_prism'),
    packTotalRange: [290, 345],
    packSizeRange: [8, 14],
    eliteLeaderChance: 0.38,
    tierWeights: {
      swarm: 18,
      core: 42,
      heavy: 24,
      elite: 16,
    },
    galleryArchetypeWeights: {
      refractive_sentinel: 32,
      prism_caster: 26,
      optic_stalker: 22,
      monolith_warden: 20,
    },
    zoneAccentHex: '#ff2e88',
  },
};

/** Maps any Sector 3 ecology species (`SpeciesSpec`) to its Gallery tactical archetype. */
export function resolveGalleryArchetypeForSpecies(species: SpeciesSpec): Act3EnemyKind {
  switch (species.baseKind) {
    case 'runner':
      return 'optic_stalker';
    case 'drone':
      return 'prism_caster';
    case 'heretic':
      return 'refractive_sentinel';
    case 'enforcer':
      return 'monolith_warden';
    case 'standin':
    case 'understudy':
      return species.tier === 'heavy' || species.tier === 'elite' ? 'monolith_warden' : 'refractive_sentinel';
  }
}

/** Resolves the tactical attack role for a Gallery archetype and scale tier. */
export function resolveSector3AttackRole(archetypeId: Act3EnemyKind, tier: ScaleTier): Sector3AttackRole {
  if (tier === 'elite') return 'elite';
  return SECTOR3_GALLERY_ARCHETYPES[archetypeId].attackRole;
}

/** Resolves overlay nameplate energy/shield metadata scaled by tier and max HP. */
export function resolveSector3NameplateEnergy(
  archetypeId: Act3EnemyKind,
  tier: ScaleTier,
  maxHp: number,
): Sector3ResolvedNameplateEnergy {
  const base = SECTOR3_GALLERY_ARCHETYPES[archetypeId].nameplateEnergy;
  const tierBonus = tier === 'elite' ? 0.15 : tier === 'heavy' ? 0.08 : tier === 'swarm' ? -0.1 : 0;
  const shieldRatio = Number(Math.max(0.1, Math.min(0.75, base.shieldRatio + tierBonus)).toFixed(3));
  const safeHp = Math.max(1, Math.round(maxHp));
  const maxShield = Math.max(1, Math.round(safeHp * shieldRatio));

  return {
    hasEnergyShield: base.hasEnergyShield,
    shieldRatio,
    maxShield,
    shieldColorHex: tier === 'elite' ? '#38bdf8' : base.shieldColorHex,
    energyBarLabel: tier === 'elite' ? `ELITE ${base.energyBarLabel}` : base.energyBarLabel,
    shieldRegenDelayTicks: base.shieldRegenDelayTicks,
    shieldRegenPerSecondRatio: base.shieldRegenPerSecondRatio,
  };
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

export const SECTOR3_AFFIX_IDS: readonly EnemyAffixId[] = ENEMY_AFFIX_IDS;

export interface Sector3ZoneAffixWeight {
  readonly id: EnemyAffixId;
  readonly weight: number;
  readonly gallerySignature: string;
}

export interface Sector3ZoneAffixPool {
  readonly zoneId: Sector3ZoneId;
  readonly canonicalZoneLevel: 13 | 15 | 17;
  readonly rareUnlockLevel: typeof SECTOR3_RARE_AFFIX_UNLOCK_LEVEL;
  readonly bossAffixCount: 0;
  readonly entries: readonly Sector3ZoneAffixWeight[];
}

export const SECTOR3_ZONE_AFFIX_POOLS: Readonly<Record<Sector3ZoneId, Sector3ZoneAffixPool>> = {
  bloom_gallery: {
    zoneId: 'bloom_gallery',
    canonicalZoneLevel: 13,
    rareUnlockLevel: SECTOR3_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'phase_flicker', weight: 17, gallerySignature: 'UV-aperture optical phase step' },
      { id: 'split_volley', weight: 16, gallerySignature: 'Chromatic prism beam splitter' },
      { id: 'arc_capacitor', weight: 12, gallerySignature: 'High-voltage gallery lamp ballast' },
      { id: 'shield_projector', weight: 11, gallerySignature: 'Polarized Fresnel containment shell' },
      { id: 'signal_jammer', weight: 9, gallerySignature: 'Optic-telemetry carrier scramble' },
      { id: 'overclocked_servos', weight: 8, gallerySignature: 'Stage-rig kinetic actuator overdrive' },
      { id: 'vampiric_siphon', weight: 6, gallerySignature: 'Photovoltaic energy-drain coupler' },
      { id: 'thermal_slag', weight: 5, gallerySignature: 'Superheated UV emitter discharge' },
      { id: 'reactive_plating', weight: 5, gallerySignature: 'Tempered gallery-glass composite' },
      { id: 'kinetic_suppressor', weight: 4, gallerySignature: 'Acoustic-damped gallery field' },
      { id: 'volatile_core', weight: 4, gallerySignature: 'Over-biased xenon capacitor core' },
      { id: 'coolant_leak', weight: 3, gallerySignature: 'Pressurized optical-chiller vent' },
    ],
  },
  triptych_monolith: {
    zoneId: 'triptych_monolith',
    canonicalZoneLevel: 15,
    rareUnlockLevel: SECTOR3_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'shield_projector', weight: 17, gallerySignature: 'Three-panel directional barrier array' },
      { id: 'reactive_plating', weight: 15, gallerySignature: 'Laminated basalt-chrome armor plate' },
      { id: 'kinetic_suppressor', weight: 13, gallerySignature: 'Monolith inertial recoil dampener' },
      { id: 'signal_jammer', weight: 10, gallerySignature: 'Triptych sensor-grid interference' },
      { id: 'phase_flicker', weight: 9, gallerySignature: 'Mirror-plane refraction shift' },
      { id: 'split_volley', weight: 8, gallerySignature: 'Tri-axis collimator emitter' },
      { id: 'arc_capacitor', weight: 7, gallerySignature: 'Panel-bus high-voltage surge' },
      { id: 'vampiric_siphon', weight: 6, gallerySignature: 'Capacitive hull-repair tap' },
      { id: 'overclocked_servos', weight: 5, gallerySignature: 'Heavy-gantry servo overdrive' },
      { id: 'volatile_core', weight: 4, gallerySignature: 'Unstable monolith capacitor bank' },
      { id: 'thermal_slag', weight: 3, gallerySignature: 'Fused optical-slag discharge' },
      { id: 'coolant_leak', weight: 3, gallerySignature: 'Ruptured cryogenic mirror-chiller' },
    ],
  },
  polarized_prism: {
    zoneId: 'polarized_prism',
    canonicalZoneLevel: 17,
    rareUnlockLevel: SECTOR3_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'split_volley', weight: 16, gallerySignature: 'Ruby-chevron tri-beam diffraction' },
      { id: 'arc_capacitor', weight: 15, gallerySignature: 'Polarized laser-bus arc discharge' },
      { id: 'volatile_core', weight: 13, gallerySignature: 'Critical prism-resonator rupture' },
      { id: 'phase_flicker', weight: 11, gallerySignature: 'High-frequency polarization blink' },
      { id: 'shield_projector', weight: 10, gallerySignature: 'Chrome-dreadnought refractive dome' },
      { id: 'signal_jammer', weight: 8, gallerySignature: 'Broadband optical lock disruption' },
      { id: 'overclocked_servos', weight: 7, gallerySignature: 'Precision-gimbal pursuit overdrive' },
      { id: 'vampiric_siphon', weight: 6, gallerySignature: 'Coherent-beam energy siphon' },
      { id: 'thermal_slag', weight: 5, gallerySignature: 'Focused ruby-beam thermal ignition' },
      { id: 'reactive_plating', weight: 4, gallerySignature: 'Mirror-alloy reactive laminate' },
      { id: 'kinetic_suppressor', weight: 3, gallerySignature: 'Polarized momentum baffle' },
      { id: 'coolant_leak', weight: 2, gallerySignature: 'Laser-cavity dielectric vent' },
    ],
  },
};

export interface RollSector3AffixesInput {
  readonly seed: number;
  readonly enemyId: number | string;
  readonly zoneId: Sector3ZoneId;
  readonly unitLevel: number;
  readonly category: EnemyAffixCategory;
}

/**
 * Deterministically selects `0..3` unique affixes from the zone's weighted 12-affix pool:
 * - `boss`: ALWAYS `[]` (0-affix Boss exemption in Campaign mode).
 * - `rare`: `0` at Lv <= 9, `1` at Lv 10..19, `1..2` at Lv 20..29, `2..3` at Lv 30+.
 * - `common`: `0` at Lv 1, infrequent `1` at Lv 2..29, rare `2` at Lv 30+.
 */
export function rollSector3EnemyAffixes(input: RollSector3AffixesInput): readonly EnemyAffixId[] {
  if (input.category === 'boss') {
    return [];
  }

  const rng = createRng(deriveSeed(input.seed, `s3_affix:${input.zoneId}:${input.enemyId}`));
  const countRoll = rng.next();
  const count = rollEnemyAffixCount(input.unitLevel, input.category, countRoll);
  if (count <= 0) {
    return [];
  }

  const poolEntries = [...SECTOR3_ZONE_AFFIX_POOLS[input.zoneId].entries];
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

export interface Sector3PackSpawnCandidate {
  readonly id: number | string;
  readonly x: number;
  readonly z: number;
  readonly unitLevel: number;
  readonly category: EnemyAffixCategory;
}

export interface Sector3PackAffixAssignment {
  readonly id: number | string;
  readonly category: EnemyAffixCategory;
  readonly affixes: readonly EnemyAffixId[];
  readonly affixDefs: readonly EnemyAffixDef[];
  readonly strippedByAntiClump: boolean;
}

/**
 * Assigns Sector 3 zone-weighted 12-affix rolls across a pack while enforcing
 * spatial anti-clumping (`>= 8.0 m` common separation, `<= 2` per `10.0 m` cluster)
 * and the strict 0-affix Boss exemption.
 */
export function assignSector3PackAffixes(
  zoneId: Sector3ZoneId,
  spawns: readonly Sector3PackSpawnCandidate[],
  seed: number,
): Sector3PackAffixAssignment[] {
  const minSepSq = CAMPAIGN_AFFIX_MIN_SEPARATION_M * CAMPAIGN_AFFIX_MIN_SEPARATION_M;
  const clusterRadiusSq = CAMPAIGN_AFFIX_CLUSTER_RADIUS_M * CAMPAIGN_AFFIX_CLUSTER_RADIUS_M;

  const rolledList = spawns.map((spawn) =>
    rollSector3EnemyAffixes({
      seed,
      enemyId: spawn.id,
      zoneId,
      unitLevel: spawn.unitLevel,
      category: spawn.category,
    }),
  );

  const results: Sector3PackAffixAssignment[] = spawns.map((spawn) => ({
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
// 3-Phase Gallery Zone Boss Profiles (0.8 s invuln + shockwave at 66%/33% HP)
// ============================================================================

export type Sector3ZoneBossId = Act3ZoneBossId;

export type Sector3BossArenaHazard =
  'none' | 'uv_aperture_lanes' | 'triptych_mirror_walls' | 'prismatic_laser_grid';

export interface Sector3ZoneBossPhaseProfile {
  readonly phase: BossPhase;
  readonly designation: string;
  readonly hpRatioUpper: number;
  readonly hpRatioLower: number;
  readonly invulnTicksOnEntry: 0 | typeof SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS;
  readonly invulnSecondsOnEntry: 0 | 0.8;
  readonly emitsShockwaveKnockback: boolean;
  readonly damageMultiplier: number;
  readonly speedMultiplier: number;
  readonly cadenceMultiplier: number;
  readonly patterns: readonly BossPatternId[];
  readonly gallerySignatures: readonly Act3BossPatternId[];
  readonly addSpawnCount: number;
  readonly addArchetype: Act3EnemyKind | null;
  readonly arenaHazard: Sector3BossArenaHazard;
}

export interface Sector3ZoneBossProfile {
  readonly zoneId: Sector3ZoneId;
  readonly bossId: Sector3ZoneBossId;
  readonly bossName: string;
  readonly archetype: BossArchetype;
  readonly baseKind: 'understudy';
  readonly isBoss: true;
  readonly canonicalZoneLevel: 13 | 15 | 17;
  readonly canonicalBossLevel: 16 | 18 | 20;
  readonly bossLevelDelta: typeof SECTOR3_BOSS_LEVEL_DELTA;
  readonly maxAffixes: 0;
  readonly baseHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly aggroRadius: number;
  readonly nameplateEnergy: Sector3NameplateEnergyMeta;
  readonly phase2ThresholdRatio: typeof BOSS_PHASE_THRESHOLDS.phase2MaxRatio;
  readonly phase3ThresholdRatio: typeof BOSS_PHASE_THRESHOLDS.phase3MaxRatio;
  readonly phaseShiftInvulnTicks: typeof SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS;
  readonly phaseShiftInvulnSeconds: number;
  readonly shockwaveRadiusMeters: number;
  readonly shockwaveKnockbackMeters: number;
  readonly ringAccentHex: number;
  readonly deathArchetype: 'chrome_dreadnought';
  readonly lootProfileId: 'act3_zone_boss';
  readonly signatureRelicId: string;
  readonly phases: Readonly<Record<BossPhase, Sector3ZoneBossPhaseProfile>>;
}

export const SECTOR3_ZONE_BOSS_PROFILES: Readonly<Record<Sector3ZoneId, Sector3ZoneBossProfile>> = {
  bloom_gallery: {
    zoneId: 'bloom_gallery',
    bossId: 'ultraviolet_choreographer',
    bossName: TILESET_ECOLOGIES.bloom_gallery?.boss.name ?? 'ULTRAVIOLET CHOREOGRAPHER',
    archetype: TILESET_BOSS_ARCHETYPES.bloom_gallery ?? 'chrome_dreadnought',
    baseKind: 'understudy',
    isBoss: true,
    canonicalZoneLevel: 13,
    canonicalBossLevel: 16,
    bossLevelDelta: SECTOR3_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 1480,
    baseDamage: 38,
    armor: 12,
    speed: 3.45,
    radius: 1.44,
    aggroRadius: 20,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.4,
      shieldColorHex: '#c084fc',
      energyBarLabel: 'UV APERTURE SHIELD',
      shieldRegenDelayTicks: 240,
      shieldRegenPerSecondRatio: 0.1,
    },
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 8.0,
    shockwaveKnockbackMeters: 4.8,
    ringAccentHex: 0xc084fc,
    deathArchetype: 'chrome_dreadnought',
    lootProfileId: 'act3_zone_boss',
    signatureRelicId: 'uv_choreographer_prism',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Ultraviolet Collimator Sweep',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['piercing_lance', 'cleave_sweep'],
        gallerySignatures: ['mirage_scatter_ring', 'prism_sweep_arc'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Aperture Bloom Refraction',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.2,
        speedMultiplier: 1.14,
        cadenceMultiplier: 0.85,
        patterns: ['piercing_lance', 'halo_charge', 'cleave_sweep'],
        gallerySignatures: ['optic_lattice_barrage', 'mirage_scatter_ring', 'prism_sweep_arc'],
        addSpawnCount: 2,
        addArchetype: 'prism_caster',
        arenaHazard: 'uv_aperture_lanes',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Full-Spectrum Overexposure',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.42,
        speedMultiplier: 1.26,
        cadenceMultiplier: 0.72,
        patterns: ['piercing_lance', 'halo_charge', 'cleave_sweep', 'ground_fissure'],
        gallerySignatures: ['chrome_beam_split', 'optic_lattice_barrage', 'mirage_scatter_ring'],
        addSpawnCount: 2,
        addArchetype: 'refractive_sentinel',
        arenaHazard: 'prismatic_laser_grid',
      },
    },
  },
  triptych_monolith: {
    zoneId: 'triptych_monolith',
    bossId: 'three_panel_warden',
    bossName: TILESET_ECOLOGIES.triptych_monolith?.boss.name ?? 'THE THREE-PANEL WARDEN',
    archetype: TILESET_BOSS_ARCHETYPES.triptych_monolith ?? 'chrome_dreadnought',
    baseKind: 'understudy',
    isBoss: true,
    canonicalZoneLevel: 15,
    canonicalBossLevel: 18,
    bossLevelDelta: SECTOR3_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 1720,
    baseDamage: 42,
    armor: 16,
    speed: 2.95,
    radius: 1.56,
    aggroRadius: 19,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.5,
      shieldColorHex: '#e2e8f0',
      energyBarLabel: 'TRIPTYCH BARRIER',
      shieldRegenDelayTicks: 240,
      shieldRegenPerSecondRatio: 0.09,
    },
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 8.4,
    shockwaveKnockbackMeters: 5.1,
    ringAccentHex: 0x38bdf8,
    deathArchetype: 'chrome_dreadnought',
    lootProfileId: 'act3_zone_boss',
    signatureRelicId: 'triptych_monolith_plate',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Three-Panel Containment Lock',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['cleave_sweep', 'ground_fissure'],
        gallerySignatures: ['prism_sweep_arc', 'monolith_prism_slam'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Rotated Mirror Partition',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.24,
        speedMultiplier: 1.15,
        cadenceMultiplier: 0.83,
        patterns: ['cleave_sweep', 'ground_fissure', 'halo_charge'],
        gallerySignatures: ['monolith_prism_slam', 'mirage_scatter_ring', 'prism_sweep_arc'],
        addSpawnCount: 2,
        addArchetype: 'monolith_warden',
        arenaHazard: 'triptych_mirror_walls',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Monolith Convergence Array',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.46,
        speedMultiplier: 1.28,
        cadenceMultiplier: 0.7,
        patterns: ['cleave_sweep', 'ground_fissure', 'halo_charge', 'piercing_lance'],
        gallerySignatures: ['monolith_prism_slam', 'chrome_beam_split', 'optic_lattice_barrage'],
        addSpawnCount: 3,
        addArchetype: 'refractive_sentinel',
        arenaHazard: 'prismatic_laser_grid',
      },
    },
  },
  polarized_prism: {
    zoneId: 'polarized_prism',
    bossId: 'ruby_chevron_prime',
    bossName: TILESET_ECOLOGIES.polarized_prism?.boss.name ?? 'RUBY CHEVRON PRIME',
    archetype: TILESET_BOSS_ARCHETYPES.polarized_prism ?? 'chrome_dreadnought',
    baseKind: 'understudy',
    isBoss: true,
    canonicalZoneLevel: 17,
    canonicalBossLevel: 20,
    bossLevelDelta: SECTOR3_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 1940,
    baseDamage: 46,
    armor: 15,
    speed: 3.35,
    radius: 1.52,
    aggroRadius: 21,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.45,
      shieldColorHex: '#ff2e88',
      energyBarLabel: 'CHEVRON PRISM SHIELD',
      shieldRegenDelayTicks: 210,
      shieldRegenPerSecondRatio: 0.11,
    },
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 8.8,
    shockwaveKnockbackMeters: 5.4,
    ringAccentHex: 0xff2e88,
    deathArchetype: 'chrome_dreadnought',
    lootProfileId: 'act3_zone_boss',
    signatureRelicId: 'ruby_chevron_optics',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Polarized Aperture Lock',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['piercing_lance', 'halo_charge'],
        gallerySignatures: ['chrome_beam_split', 'optic_lattice_barrage'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Ruby Chevron Beam-Split',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.26,
        speedMultiplier: 1.18,
        cadenceMultiplier: 0.82,
        patterns: ['piercing_lance', 'halo_charge', 'ground_fissure'],
        gallerySignatures: ['chrome_beam_split', 'optic_lattice_barrage', 'mirage_scatter_ring'],
        addSpawnCount: 2,
        addArchetype: 'optic_stalker',
        arenaHazard: 'triptych_mirror_walls',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Dreadnought Overdrive Convergence',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.5,
        speedMultiplier: 1.32,
        cadenceMultiplier: 0.68,
        patterns: ['piercing_lance', 'halo_charge', 'ground_fissure', 'cleave_sweep'],
        gallerySignatures: [
          'dreadnought_overdrive_convergence',
          'chrome_beam_split',
          'optic_lattice_barrage',
        ],
        addSpawnCount: 3,
        addArchetype: 'refractive_sentinel',
        arenaHazard: 'prismatic_laser_grid',
      },
    },
  },
};

export function resolveSector3BossPhase(hp: number, maxHp: number): BossPhase {
  if (!Number.isFinite(maxHp) || maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio <= BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 3;
  if (ratio <= BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 2;
  return 1;
}

export interface Sector3BossPhaseShiftEvaluation {
  readonly zoneId: Sector3ZoneId;
  readonly bossId: Sector3ZoneBossId;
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
  readonly arenaHazard: Sector3BossArenaHazard;
  readonly addSpawnCount: number;
  readonly addArchetype: Act3EnemyKind | null;
}

/**
 * Evaluates a Sector 3 Zone Boss HP transition against the 66% and 33% thresholds.
 * Crossing either boundary triggers a 48-tick (0.8 s) invulnerability window and
 * radial shockwave knockback impulse.
 */
export function evaluateSector3BossPhaseShift(
  zoneId: Sector3ZoneId,
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Sector3BossPhaseShiftEvaluation {
  const profile = SECTOR3_ZONE_BOSS_PROFILES[zoneId];
  const previousPhase = resolveSector3BossPhase(prevHp, maxHp);
  const nextPhase = resolveSector3BossPhase(nextHp, maxHp);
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

export interface Sector3BossSpawnSpec {
  readonly zoneId: Sector3ZoneId;
  readonly bossId: Sector3ZoneBossId;
  readonly bossName: string;
  readonly archetype: BossArchetype;
  readonly baseKind: 'understudy';
  readonly isBoss: true;
  readonly spawnLevel: number;
  readonly frozenAtSpawn: true;
  readonly affixes: readonly EnemyAffixId[];
  readonly maxHp: number;
  readonly maxShield: number;
  readonly nameplateEnergy: Sector3ResolvedNameplateEnergy;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly deathArchetype: 'chrome_dreadnought';
  readonly lootProfileId: 'act3_zone_boss';
  readonly signatureRelicId: string;
}

/**
 * Builds a complete spawn spec for a Sector 3 Zone Boss:
 * - Spawn level strictly equals `activeLevel + 3` (`playerLevel + 3` when dynamicScaling is enabled).
 * - Affixes strictly `[]` (0-affix Boss exemption in Campaign mode).
 * - Guaranteed `isBoss: true` and `lootProfileId: 'act3_zone_boss'`.
 */
export function createSector3BossSpawnSpec(
  zoneId: Sector3ZoneId,
  options: ResolveSector3ActiveLevelOptions = {},
): Sector3BossSpawnSpec {
  const profile = SECTOR3_ZONE_BOSS_PROFILES[zoneId];
  const activeLevel = resolveSector3ActiveLevel(zoneId, options);
  const spawnLevel = resolveSector3BossSpawnLevel(activeLevel);
  const levelScale = 1 + 0.14 * (spawnLevel - 1);
  const maxHp = Math.round(profile.baseHp * levelScale);
  const maxShield = Math.max(1, Math.round(maxHp * profile.nameplateEnergy.shieldRatio));

  return {
    zoneId,
    bossId: profile.bossId,
    bossName: profile.bossName,
    archetype: profile.archetype,
    baseKind: 'understudy',
    isBoss: true,
    spawnLevel,
    frozenAtSpawn: true,
    affixes: [],
    maxHp,
    maxShield,
    nameplateEnergy: {
      ...profile.nameplateEnergy,
      maxShield,
    },
    baseDamage: Math.round(profile.baseDamage * levelScale),
    armor: profile.armor,
    speed: profile.speed,
    radius: profile.radius,
    deathArchetype: profile.deathArchetype,
    lootProfileId: profile.lootProfileId,
    signatureRelicId: profile.signatureRelicId,
  };
}

// ============================================================================
// Gallery Death Choreography & Loot Drop Mappings
// ============================================================================

export type Sector3BossDeathArchetype = 'chrome_dreadnought';

export type Sector3RareDeathVariant =
  | 'sheared_scanline_collapse'
  | 'filigree_ink_unravel'
  | 'capacitor_arc_shortout'
  | 'prism_refraction_shatter';

export type Sector3FloorResiduePaint = 'CRIMSON' | 'AMBER' | 'CYAN' | 'FOAM';

export interface Sector3DeathChoreographySpec {
  readonly bossArchetype: Sector3BossDeathArchetype;
  readonly bossDurationSeconds: 2.35;
  readonly bossEmissiveHex: 0x7a3cff;
  readonly bossFoleyPrefix: 'boss_death_chrome';
  readonly bossShockwaveMaxM: 5.2;
  readonly bossStainMaxM: 3.1;
  readonly rareVariantByBaseKind: Readonly<Record<Exclude<EnemyKind, 'understudy'>, Sector3RareDeathVariant>>;
  readonly rareVariantByGalleryArchetype: Readonly<Record<Act3EnemyKind, Sector3RareDeathVariant>>;
  readonly rareDurationSeconds: Readonly<Record<Sector3RareDeathVariant, number>>;
  readonly commonDissolveFoamSteps: 300;
  readonly commonResiduePaintByZone: Readonly<Record<Sector3ZoneId, Sector3FloorResiduePaint>>;
}

export const SECTOR3_DEATH_CHOREOGRAPHY: Sector3DeathChoreographySpec = {
  bossArchetype: 'chrome_dreadnought',
  bossDurationSeconds: 2.35,
  bossEmissiveHex: 0x7a3cff,
  bossFoleyPrefix: 'boss_death_chrome',
  bossShockwaveMaxM: 5.2,
  bossStainMaxM: 3.1,
  rareVariantByBaseKind: {
    runner: 'sheared_scanline_collapse',
    heretic: 'prism_refraction_shatter',
    drone: 'capacitor_arc_shortout',
    enforcer: 'filigree_ink_unravel',
    standin: 'prism_refraction_shatter',
  },
  rareVariantByGalleryArchetype: {
    refractive_sentinel: 'prism_refraction_shatter',
    prism_caster: 'capacitor_arc_shortout',
    optic_stalker: 'sheared_scanline_collapse',
    monolith_warden: 'filigree_ink_unravel',
  },
  rareDurationSeconds: {
    sheared_scanline_collapse: 0.56,
    filigree_ink_unravel: 0.66,
    capacitor_arc_shortout: 0.52,
    prism_refraction_shatter: 0.68,
  },
  commonDissolveFoamSteps: 300,
  commonResiduePaintByZone: {
    bloom_gallery: 'CYAN',
    triptych_monolith: 'FOAM',
    polarized_prism: 'CRIMSON',
  },
};

export interface Sector3ResolvedDeathChoreography {
  readonly category: EnemyAffixCategory;
  readonly bossArchetype: Sector3BossDeathArchetype | null;
  readonly rareVariant: Sector3RareDeathVariant | null;
  readonly durationSeconds: number;
  readonly foamDissolveSteps: number;
  readonly residuePaint: Sector3FloorResiduePaint;
  readonly foleyPrefix: string;
}

export function resolveSector3DeathChoreography(input: {
  readonly category: EnemyAffixCategory;
  readonly zoneId: Sector3ZoneId;
  readonly galleryArchetype?: Act3EnemyKind;
  readonly baseKind?: EnemyKind;
}): Sector3ResolvedDeathChoreography {
  const residuePaint = SECTOR3_DEATH_CHOREOGRAPHY.commonResiduePaintByZone[input.zoneId];

  if (input.category === 'boss') {
    return {
      category: 'boss',
      bossArchetype: SECTOR3_DEATH_CHOREOGRAPHY.bossArchetype,
      rareVariant: null,
      durationSeconds: SECTOR3_DEATH_CHOREOGRAPHY.bossDurationSeconds,
      foamDissolveSteps: SECTOR3_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
      residuePaint,
      foleyPrefix: SECTOR3_DEATH_CHOREOGRAPHY.bossFoleyPrefix,
    };
  }

  if (input.category === 'rare') {
    const rareVariant: Sector3RareDeathVariant = input.galleryArchetype
      ? SECTOR3_DEATH_CHOREOGRAPHY.rareVariantByGalleryArchetype[input.galleryArchetype]
      : input.baseKind && input.baseKind !== 'understudy'
        ? SECTOR3_DEATH_CHOREOGRAPHY.rareVariantByBaseKind[input.baseKind]
        : 'prism_refraction_shatter';

    return {
      category: 'rare',
      bossArchetype: null,
      rareVariant,
      durationSeconds: SECTOR3_DEATH_CHOREOGRAPHY.rareDurationSeconds[rareVariant],
      foamDissolveSteps: SECTOR3_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
      residuePaint,
      foleyPrefix: `rare_death_${rareVariant}`,
    };
  }

  return {
    category: 'common',
    bossArchetype: null,
    rareVariant: null,
    durationSeconds: 0.35,
    foamDissolveSteps: SECTOR3_DEATH_CHOREOGRAPHY.commonDissolveFoamSteps,
    residuePaint,
    foleyPrefix: 'common_dissolve_foam',
  };
}

export interface Sector3ZoneLootMapping {
  readonly zoneId: Sector3ZoneId;
  readonly canonicalZoneLevel: 13 | 15 | 17;
  readonly canonicalBossLevel: 16 | 18 | 20;
  readonly maxEligibleTierAtZoneEntry: Tier;
  readonly maxEligibleTierAtBossSpawn: Tier;
  readonly bossSignatureRelicId: string;
  readonly capstoneRelicId: string;
  readonly rewardProfileByCategory: Readonly<Record<EnemyAffixCategory, Act3RewardProfileId>>;
}

const CAPSTONE_RELIC_ID =
  ACT3_RELIC_CATALOG.find((r) => r.sourceBossId === 'chrome_dreadnought')?.id ??
  'chrome_dreadnought_splitter';

export const SECTOR3_LOOT_MAPPINGS: Readonly<Record<Sector3ZoneId, Sector3ZoneLootMapping>> = {
  bloom_gallery: {
    zoneId: 'bloom_gallery',
    canonicalZoneLevel: 13,
    canonicalBossLevel: 16,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(13),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(16),
    bossSignatureRelicId: 'uv_choreographer_prism',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act3_common',
      rare: 'act3_elite',
      boss: 'act3_zone_boss',
    },
  },
  triptych_monolith: {
    zoneId: 'triptych_monolith',
    canonicalZoneLevel: 15,
    canonicalBossLevel: 18,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(15),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(18),
    bossSignatureRelicId: 'triptych_monolith_plate',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act3_common',
      rare: 'act3_elite',
      boss: 'act3_zone_boss',
    },
  },
  polarized_prism: {
    zoneId: 'polarized_prism',
    canonicalZoneLevel: 17,
    canonicalBossLevel: 20,
    maxEligibleTierAtZoneEntry: maxEligibleTierForLevel(17),
    maxEligibleTierAtBossSpawn: maxEligibleTierForLevel(20),
    bossSignatureRelicId: 'ruby_chevron_optics',
    capstoneRelicId: CAPSTONE_RELIC_ID,
    rewardProfileByCategory: {
      common: 'act3_common',
      rare: 'act3_elite',
      boss: 'act3_zone_boss',
    },
  },
};

export interface RollSector3LootInput {
  readonly seed: number;
  readonly zoneId: Sector3ZoneId;
  readonly category: EnemyAffixCategory;
  readonly unitLevel: number;
  readonly floorIndex?: number;
  readonly friction?: number;
}

export interface Sector3LootItemDrop {
  readonly tier: Tier;
  readonly relicId: string | null;
}

export interface Sector3LootOutcome {
  readonly zoneId: Sector3ZoneId;
  readonly category: EnemyAffixCategory;
  readonly isBoss: boolean;
  readonly rewardProfileId: Act3RewardProfileId;
  readonly maxEligibleTier: Tier;
  readonly items: readonly Sector3LootItemDrop[];
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
}

/**
 * Deterministically rolls Sector 3 Gallery loot metadata respecting canonical rarity unlock
 * levels (Tier 4 Epic unlocked at Lv 12, Tier 5 Legendary unlocked at Lv 18) and Zone Boss
 * guaranteed `isBoss` loot profile + signature optical hardware.
 */
export function rollSector3ZoneLoot(input: RollSector3LootInput): Sector3LootOutcome {
  const mapping = SECTOR3_LOOT_MAPPINGS[input.zoneId];
  const isBoss = input.category === 'boss';
  const rewardProfileId = mapping.rewardProfileByCategory[input.category];
  const profile = ACT3_REWARD_PROFILES[rewardProfileId];
  const rng = createRng(
    deriveSeed(input.seed, `s3_loot:${input.zoneId}:${input.category}:${input.unitLevel}`),
  );
  const maxEligibleTier = maxEligibleTierForLevel(input.unitLevel);

  const dynamicSource = isBoss ? 'boss' : input.category === 'rare' ? 'elite' : 'mob';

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

  const items: Sector3LootItemDrop[] = [];
  const minFloorTier: Tier = isBoss ? (Math.min(4, maxEligibleTier) as Tier) : 1;

  for (let i = 0; i < profile.guaranteedItemCount; i++) {
    const tier = rollCappedTier(minFloorTier);
    const relicId = isBoss && i === 0 && maxEligibleTier >= 4 ? mapping.bossSignatureRelicId : null;
    items.push({ tier, relicId });
  }

  if (rng.chance(profile.bonusItemChance)) {
    const tier = rollCappedTier(minFloorTier);
    const relicId =
      isBoss && tier >= 4 && !items.some((it) => it.relicId !== null) ? mapping.bossSignatureRelicId : null;
    items.push({ tier, relicId });
  }

  const scrip = rng.int(profile.scripMin, profile.scripMax);
  const tape = rng.int(profile.tapeMin, profile.tapeMax);
  const redactions = rng.chance(profile.redactionChance) ? 1 : 0;

  return {
    zoneId: input.zoneId,
    category: input.category,
    isBoss,
    rewardProfileId,
    maxEligibleTier,
    items,
    scrip,
    tape,
    redactions,
  };
}

// ============================================================================
// Deterministic Sector 3 Pack Builder (Ecology + Levels + Affixes + Death/Loot)
// ============================================================================

export interface BuildSector3PackInput {
  readonly seed: number;
  readonly zoneId: Sector3ZoneId;
  readonly floorIndex: number;
  readonly packIndex?: number;
  readonly originX?: number;
  readonly originZ?: number;
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface Sector3PackMemberSpec {
  readonly memberId: string;
  readonly species: SpeciesSpec;
  readonly galleryArchetype: Act3EnemyKind;
  readonly silhouette: string;
  readonly attackRole: Sector3AttackRole;
  readonly baseKind: Exclude<EnemyKind, 'understudy'>;
  readonly tier: Exclude<ScaleTier, 'boss'>;
  readonly category: Exclude<EnemyAffixCategory, 'boss'>;
  readonly spawnLevel: number;
  readonly frozenAtSpawn: true;
  readonly maxHp: number;
  readonly nameplateEnergy: Sector3ResolvedNameplateEnergy;
  readonly x: number;
  readonly z: number;
  readonly affixes: readonly EnemyAffixId[];
  readonly strippedByAntiClump: boolean;
  readonly deathChoreography: Sector3ResolvedDeathChoreography;
}

export interface Sector3GeneratedPack {
  readonly zoneId: Sector3ZoneId;
  readonly floorIndex: number;
  readonly packIndex: number;
  readonly activeZoneLevel: number;
  readonly members: readonly Sector3PackMemberSpec[];
}

/**
 * Deterministically builds a Sector 3 Zone enemy pack combining:
 * - Regional tileset ecology species (`Bloom_*` / `Triptych_*` / `Prism_*`)
 * - Gallery tactical archetype bridge (`refractive_sentinel`, `prism_caster`, `optic_stalker`, `monolith_warden`)
 * - Distinct silhouettes, attack roles (`melee`, `ranged_optic`, `flanker`, `suppressor`, `elite`), and nameplate shield metadata
 * - Canonical zone level + frozen `-2..+2` variance
 * - Level-appropriate 12-affix rolls with spatial anti-clumping
 * - Gallery death choreography metadata
 */
export function buildSector3ZonePack(input: BuildSector3PackInput): Sector3GeneratedPack {
  const roster = SECTOR3_ZONE_ECOLOGIES[input.zoneId];
  const floorIndex = Math.max(1, Math.floor(input.floorIndex));
  const packIndex = Math.max(0, Math.floor(input.packIndex ?? 0));
  const activeZoneLevel = resolveSector3ActiveLevel(input.zoneId, {
    dynamicScaling: input.dynamicScaling,
    playerLevel: input.playerLevel,
  });

  const rng = createRng(deriveSeed(input.seed, `s3_pack:${input.zoneId}:f${floorIndex}:p${packIndex}`));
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
    galleryArchetype: Act3EnemyKind;
    silhouette: string;
    attackRole: Sector3AttackRole;
    baseKind: Exclude<EnemyKind, 'understudy'>;
    tier: Exclude<ScaleTier, 'boss'>;
    category: Exclude<EnemyAffixCategory, 'boss'>;
    spawnLevel: number;
    maxHp: number;
    nameplateEnergy: Sector3ResolvedNameplateEnergy;
    x: number;
    z: number;
  }[] = [];

  for (let i = 0; i < packSize; i++) {
    const tier: Exclude<ScaleTier, 'boss'> = i === 0 && hasEliteLeader ? 'elite' : pickWeightedTier();
    const pool = roster.ecology[tier];
    const species = rng.pick(pool);
    const galleryArchetype = resolveGalleryArchetypeForSpecies(species);
    const bridge = SECTOR3_GALLERY_ARCHETYPES[galleryArchetype];
    const attackRole = resolveSector3AttackRole(galleryArchetype, tier);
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

    const levelScale = 1 + 0.14 * (levelRoll.level - 1);
    const maxHp = Math.max(1, Math.round(bridge.stats.hp * species.hpMult * levelScale));
    const nameplateEnergy = resolveSector3NameplateEnergy(galleryArchetype, tier, maxHp);

    const angle = rng.range(0, Math.PI * 2);
    const dist = i === 0 ? 0 : rng.range(1.2, 5.5);
    const x = Number((originX + Math.cos(angle) * dist).toFixed(3));
    const z = Number((originZ + Math.sin(angle) * dist).toFixed(3));

    preMembers.push({
      memberId,
      species,
      galleryArchetype,
      silhouette: bridge.silhouette,
      attackRole,
      baseKind,
      tier,
      category,
      spawnLevel: levelRoll.level,
      maxHp,
      nameplateEnergy,
      x,
      z,
    });
  }

  const affixAssignments = assignSector3PackAffixes(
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

  const members: Sector3PackMemberSpec[] = preMembers.map((m, idx) => {
    const assigned = affixAssignments[idx];
    return {
      memberId: m.memberId,
      species: m.species,
      galleryArchetype: m.galleryArchetype,
      silhouette: m.silhouette,
      attackRole: m.attackRole,
      baseKind: m.baseKind,
      tier: m.tier,
      category: m.category,
      spawnLevel: m.spawnLevel,
      frozenAtSpawn: true,
      maxHp: m.maxHp,
      nameplateEnergy: m.nameplateEnergy,
      x: m.x,
      z: m.z,
      affixes: assigned?.affixes ?? [],
      strippedByAntiClump: assigned?.strippedByAntiClump ?? false,
      deathChoreography: resolveSector3DeathChoreography({
        category: m.category,
        zoneId: input.zoneId,
        galleryArchetype: m.galleryArchetype,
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
