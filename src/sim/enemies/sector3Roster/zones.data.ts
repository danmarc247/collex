/** Sector III: ids, unlock levels and the level table of its three Zones. */

import { BOSS_PHASE_THRESHOLDS } from '../../ai/bossChoreography';
import { BOSS_LEVEL_DELTA } from '../../systems/enemyLevelScaling';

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
