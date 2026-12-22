/** Sector II: which enemy archetypes and pack sizes each Zone uses. */

import type { EnemyKind } from '../../level';
import { ACT2_ENEMY_ROSTER, type Act2EnemyArchetypeDef, type Act2EnemyKind } from '../act2FoundryRoster';
import { type ScaleTier, TILESET_ECOLOGIES, type TilesetEcology } from '../ecology';
import type { Sector2RareDeathVariant } from './deathChoreography.data';
import type { Sector2ZoneId } from './zones.data';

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
