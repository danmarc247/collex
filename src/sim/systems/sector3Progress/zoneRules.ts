/** Floors, levels and the unlock order of the zones. */

import { BOSS_LEVEL_DELTA } from '../enemyLevelScaling';
import type { Sector3LevelResolveOptions, Sector3ProgressState } from './types';
import {
  SECTOR3_FIXED_ZONE_LEVELS,
  SECTOR3_ZONE_CONFIGS,
  SECTOR3_ZONE_IDS,
  SECTOR3_ZONE_MAX_FLOORS,
  type Sector3ZoneConfig,
  type Sector3ZoneId,
} from './zones.data';

/** Returns the fixed floor count (`3 / 4 / 5`) for a Sector 3 zone. */
export function getSector3ZoneFloorCount(zoneId: Sector3ZoneId): number {
  return SECTOR3_ZONE_MAX_FLOORS[zoneId];
}

/** Returns the static canonical configuration for a Sector 3 zone. */
export function getSector3ZoneConfig(zoneId: Sector3ZoneId): Sector3ZoneConfig {
  return SECTOR3_ZONE_CONFIGS[zoneId];
}

/** Alias of `getSector3ZoneConfig` mirroring `sector2Progress.ts`. */
export const getSector3ZoneSpec = getSector3ZoneConfig;

/**
 * Resolves the active Zone Level for a Sector 3 zone:
 * - Campaign pass (`dynamicScaling !== true`): strictly fixed canonical level (`13 | 15 | 17`).
 * - Post-15-Zones dynamic scaling (`dynamicScaling === true`): scales to `playerLevel` (clamped `>= 1`).
 */
export function resolveSector3ZoneLevel(
  zoneId: Sector3ZoneId,
  options: Sector3LevelResolveOptions = {},
): number {
  if (
    options.dynamicScaling === true &&
    options.playerLevel !== undefined &&
    Number.isFinite(options.playerLevel)
  ) {
    return Math.max(1, Math.floor(options.playerLevel));
  }
  return SECTOR3_FIXED_ZONE_LEVELS[zoneId];
}

/**
 * Resolves the Local Boss spawn level (`activeZoneLevel + 3`) for a Sector 3 zone:
 * `16 | 18 | 20` during the fixed canonical campaign pass.
 */
export function resolveSector3BossLevel(
  zoneId: Sector3ZoneId,
  options: Sector3LevelResolveOptions = {},
): number {
  return resolveSector3ZoneLevel(zoneId, options) + BOSS_LEVEL_DELTA;
}

/**
 * Sequential Sector 3 zone unlock check:
 * - `bloom_gallery` unlocks once Outpost III (`hub_gallery`) is authorized.
 * - `triptych_monolith` unlocks only after `bloom_gallery` is `'cleared'` with boss defeated.
 * - `polarized_prism` unlocks only after `triptych_monolith` (and prior zones) are `'cleared'` with boss defeated.
 */
export function isSector3ZoneUnlocked(state: Sector3ProgressState, zoneId: Sector3ZoneId): boolean {
  if (!state.outpost3Authorized) return false;
  const idx = SECTOR3_ZONE_IDS.indexOf(zoneId);
  if (idx < 0) return false;
  for (let i = 0; i < idx; i++) {
    const prevId = SECTOR3_ZONE_IDS[i];
    if (prevId && (state.zones[prevId].status !== 'cleared' || !state.zones[prevId].bossDefeated)) {
      return false;
    }
  }
  return true;
}
