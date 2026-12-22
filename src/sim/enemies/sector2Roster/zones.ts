/** Sector II: active Zone level and boss spawn level. */

import { SECTOR2_BOSS_LEVEL_DELTA, SECTOR2_ZONE_LEVEL_TABLE, type Sector2ZoneId } from './zones.data';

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
