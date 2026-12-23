/** The three zones of Sector III: ids, names, floors, levels, bosses, and the gate to Outpost IV. */

import { SECTOR_CATALOG } from '../../../shared/sectorCatalog';
import type { HubId } from '../../level/hubs/types';
import { GALLERY_ZONE_NAMES } from '../../level/tuning';
import { BOSS_LEVEL_DELTA } from '../enemyLevelScaling';

export const SECTOR3_ID = 3 as const;
export const SECTOR3_CODE = 'III' as const;
export const SECTOR3_NAME = 'SECTOR III — GALLERY & OPTIC' as const;

export const OUTPOST_3_HUB_ID: HubId = SECTOR_CATALOG[3].hubTileset;
export const OUTPOST_4_HUB_ID: HubId = SECTOR_CATALOG[4].hubTileset;

export const SECTOR3_ZONE_IDS = SECTOR_CATALOG[3].zoneTilesets;
export type Sector3ZoneId = (typeof SECTOR3_ZONE_IDS)[number];

export const OUTPOST4_GATE_STATES = ['locked_zones', 'awaiting_exit_lore', 'authorized_open'] as const;
export type Outpost4GateState = (typeof OUTPOST4_GATE_STATES)[number];

export const OUTPOST4_AWAITING_EXIT_LORE_PROMPT =
  'Complete Outpost III pre-exit briefing & optic telemetry seal before departing to Outpost IV.';

export const SECTOR3_ZONE_MAX_FLOORS: Readonly<Record<Sector3ZoneId, number>> = Object.freeze({
  bloom_gallery: 3,
  triptych_monolith: 4,
  polarized_prism: 5,
});

export const SECTOR3_FIXED_ZONE_LEVELS: Readonly<Record<Sector3ZoneId, number>> = Object.freeze({
  bloom_gallery: 13,
  triptych_monolith: 15,
  polarized_prism: 17,
});

export const SECTOR3_ZONE_LABELS: Readonly<Record<Sector3ZoneId, string>> = GALLERY_ZONE_NAMES;

export type Sector3ZoneBossId = 'ultraviolet_choreographer' | 'three_panel_warden' | 'ruby_chevron_prime';

export interface Sector3ZoneConfig {
  readonly zoneId: Sector3ZoneId;
  readonly label: string;
  readonly campaignZoneNumber: 7 | 8 | 9;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly bossId: Sector3ZoneBossId;
  readonly bossName: string;
  readonly fixedBossLevel: number;
}

export type Sector3ZoneSpec = Sector3ZoneConfig;

export const SECTOR3_ZONE_CONFIGS: Readonly<Record<Sector3ZoneId, Sector3ZoneConfig>> = Object.freeze({
  bloom_gallery: Object.freeze({
    zoneId: 'bloom_gallery',
    label: SECTOR3_ZONE_LABELS.bloom_gallery,
    campaignZoneNumber: 7,
    floors: SECTOR3_ZONE_MAX_FLOORS.bloom_gallery,
    fixedZoneLevel: SECTOR3_FIXED_ZONE_LEVELS.bloom_gallery,
    bossId: 'ultraviolet_choreographer',
    bossName: 'ULTRAVIOLET CHOREOGRAPHER',
    fixedBossLevel: SECTOR3_FIXED_ZONE_LEVELS.bloom_gallery + BOSS_LEVEL_DELTA,
  }),
  triptych_monolith: Object.freeze({
    zoneId: 'triptych_monolith',
    label: SECTOR3_ZONE_LABELS.triptych_monolith,
    campaignZoneNumber: 8,
    floors: SECTOR3_ZONE_MAX_FLOORS.triptych_monolith,
    fixedZoneLevel: SECTOR3_FIXED_ZONE_LEVELS.triptych_monolith,
    bossId: 'three_panel_warden',
    bossName: 'THE THREE-PANEL WARDEN',
    fixedBossLevel: SECTOR3_FIXED_ZONE_LEVELS.triptych_monolith + BOSS_LEVEL_DELTA,
  }),
  polarized_prism: Object.freeze({
    zoneId: 'polarized_prism',
    label: SECTOR3_ZONE_LABELS.polarized_prism,
    campaignZoneNumber: 9,
    floors: SECTOR3_ZONE_MAX_FLOORS.polarized_prism,
    fixedZoneLevel: SECTOR3_FIXED_ZONE_LEVELS.polarized_prism,
    bossId: 'ruby_chevron_prime',
    bossName: 'RUBY CHEVRON PRIME',
    fixedBossLevel: SECTOR3_FIXED_ZONE_LEVELS.polarized_prism + BOSS_LEVEL_DELTA,
  }),
});

export const SECTOR3_ZONE_SPECS = SECTOR3_ZONE_CONFIGS;
