/** Sector III: which enemy archetypes and pack sizes each Zone uses. */

import type { EnemyKind } from '../../level';
import { ACT3_ENEMY_ROSTER, type Act3EnemyArchetypeDef, type Act3EnemyKind } from '../act3GalleryRoster';
import { type ScaleTier, TILESET_ECOLOGIES, type TilesetEcology } from '../ecology';
import type { Sector3RareDeathVariant } from './deathChoreography.data';
import type { Sector3ZoneId } from './zones.data';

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
