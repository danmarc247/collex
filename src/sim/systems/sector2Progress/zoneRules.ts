/** Floors, levels and the unlock order of the zones. */

import { BOSS_LEVEL_DELTA } from '../enemyLevelScaling';
import type { Sector2LevelResolveOptions, Sector2ProgressState } from './types';
import {
  SECTOR2_FIXED_ZONE_LEVELS,
  SECTOR2_ZONE_IDS,
  SECTOR2_ZONE_MAX_FLOORS,
  SECTOR2_ZONE_SPECS,
  type Sector2ZoneId,
  type Sector2ZoneSpec,
} from './zones.data';

/** Returns the fixed floor count (`3 / 4 / 5`) for a Sector 2 zone. */
export function getSector2ZoneFloorCount(zoneId: Sector2ZoneId): number {
  return SECTOR2_ZONE_MAX_FLOORS[zoneId];
}

/** Returns the static canonical specification for a Sector 2 zone. */
export function getSector2ZoneSpec(zoneId: Sector2ZoneId): Sector2ZoneSpec {
  return SECTOR2_ZONE_SPECS[zoneId];
}

/**
 * Resolves the active Zone Level for a Sector 2 zone:
 * - Campaign pass (`dynamicScaling !== true`): strictly fixed canonical level (`7 | 9 | 11`).
 * - Post-15-Zones dynamic scaling (`dynamicScaling === true`): scales to `playerLevel` (clamped `>= 1`).
 */
export function resolveSector2ZoneLevel(
  zoneId: Sector2ZoneId,
  options: Sector2LevelResolveOptions = {},
): number {
  if (
    options.dynamicScaling === true &&
    options.playerLevel !== undefined &&
    Number.isFinite(options.playerLevel)
  ) {
    return Math.max(1, Math.floor(options.playerLevel));
  }
  return SECTOR2_FIXED_ZONE_LEVELS[zoneId];
}

/**
 * Resolves the Local Boss spawn level (`activeZoneLevel + 3`) for a Sector 2 zone:
 * `10 | 12 | 14` during the fixed canonical campaign pass.
 */
export function resolveSector2BossLevel(
  zoneId: Sector2ZoneId,
  options: Sector2LevelResolveOptions = {},
): number {
  return resolveSector2ZoneLevel(zoneId, options) + BOSS_LEVEL_DELTA;
}

/**
 * Sequential Sector 2 zone unlock check:
 * - `sodium_lightbox` is unlocked initially.
 * - `ferrofluid_forge` unlocks only after `sodium_lightbox` is `'cleared'`.
 * - `amber_dew` unlocks only after `ferrofluid_forge` (and prior zones) are `'cleared'`.
 */
export function isSector2ZoneUnlocked(state: Sector2ProgressState, zoneId: Sector2ZoneId): boolean {
  const idx = SECTOR2_ZONE_IDS.indexOf(zoneId);
  if (idx < 0) return false;
  for (let i = 0; i < idx; i++) {
    const prevId = SECTOR2_ZONE_IDS[i];
    if (prevId && state.zones[prevId].status !== 'cleared') {
      return false;
    }
  }
  return true;
}
