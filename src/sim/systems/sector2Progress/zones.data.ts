/** The three zones of Sector II: ids, names, floors, levels, bosses, and the gate to Outpost III. */

import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import type { HubId } from '../../level/hubs/types';
import { BOSS_LEVEL_DELTA } from '../enemyLevelScaling';

export const OUTPOST_3_HUB_ID: HubId = SECTOR_CATALOG[3].hubTileset;

export const SECTOR2_ZONE_IDS = SECTOR_CATALOG[2].zoneTilesets;
export type Sector2ZoneId = (typeof SECTOR2_ZONE_IDS)[number];

export const OUTPOST3_GATE_STATES = ['locked_zones', 'awaiting_exit_lore', 'authorized_open'] as const;
export type Outpost3GateState = (typeof OUTPOST3_GATE_STATES)[number];

export const OUTPOST3_AWAITING_EXIT_LORE_PROMPT =
  'Complete Outpost II transit authorization & foundry telemetry seal before departing to Outpost III.';

export const SECTOR2_ZONE_MAX_FLOORS: Readonly<Record<Sector2ZoneId, number>> = Object.freeze({
  sodium_lightbox: 3,
  ferrofluid_forge: 4,
  amber_dew: 5,
});

export const SECTOR2_FIXED_ZONE_LEVELS: Readonly<Record<Sector2ZoneId, number>> = Object.freeze({
  sodium_lightbox: 7,
  ferrofluid_forge: 9,
  amber_dew: 11,
});

export const SECTOR2_ZONE_LABELS: Readonly<Record<Sector2ZoneId, string>> = Object.freeze({
  sodium_lightbox: 'SODIUM LIGHTBOX',
  ferrofluid_forge: 'FERROFLUID FORGE',
  amber_dew: 'AMBER DEW',
});

export type Sector2ZoneBossId = 'monolith_arbiter' | 'copper_oxide_king' | 'amber_hydra';

export interface Sector2ZoneSpec {
  readonly zoneId: Sector2ZoneId;
  readonly label: string;
  readonly campaignZoneNumber: 4 | 5 | 6;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossId: Sector2ZoneBossId;
  readonly bossName: string;
  readonly fixedBossLevel: number;
}

export const SECTOR2_ZONE_SPECS: Readonly<Record<Sector2ZoneId, Sector2ZoneSpec>> = Object.freeze({
  sodium_lightbox: Object.freeze({
    zoneId: 'sodium_lightbox',
    label: SECTOR2_ZONE_LABELS.sodium_lightbox,
    campaignZoneNumber: 4,
    floors: SECTOR2_ZONE_MAX_FLOORS.sodium_lightbox,
    fixedZoneLevel: SECTOR2_FIXED_ZONE_LEVELS.sodium_lightbox,
    bossId: 'monolith_arbiter',
    bossName: 'MONOLITH ARBITER',
    fixedBossLevel: SECTOR2_FIXED_ZONE_LEVELS.sodium_lightbox + BOSS_LEVEL_DELTA,
  }),
  ferrofluid_forge: Object.freeze({
    zoneId: 'ferrofluid_forge',
    label: SECTOR2_ZONE_LABELS.ferrofluid_forge,
    campaignZoneNumber: 5,
    floors: SECTOR2_ZONE_MAX_FLOORS.ferrofluid_forge,
    fixedZoneLevel: SECTOR2_FIXED_ZONE_LEVELS.ferrofluid_forge,
    bossId: 'copper_oxide_king',
    bossName: 'COPPER-OXIDE PRIME',
    fixedBossLevel: SECTOR2_FIXED_ZONE_LEVELS.ferrofluid_forge + BOSS_LEVEL_DELTA,
  }),
  amber_dew: Object.freeze({
    zoneId: 'amber_dew',
    label: SECTOR2_ZONE_LABELS.amber_dew,
    campaignZoneNumber: 6,
    floors: SECTOR2_ZONE_MAX_FLOORS.amber_dew,
    fixedZoneLevel: SECTOR2_FIXED_ZONE_LEVELS.amber_dew,
    bossId: 'amber_hydra',
    bossName: 'AMBER MANIFOLD',
    fixedBossLevel: SECTOR2_FIXED_ZONE_LEVELS.amber_dew + BOSS_LEVEL_DELTA,
  }),
});
