/** Sector II: ids, unlock levels and the level table of its three Zones. */

import { BOSS_PHASE_THRESHOLDS } from '../../ai/bossChoreography';
import { BOSS_LEVEL_DELTA } from '../../systems/enemyLevelScaling';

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
