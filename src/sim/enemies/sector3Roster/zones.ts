/** Sector III: active Zone level and boss spawn level. */

import { SECTOR3_BOSS_LEVEL_DELTA, SECTOR3_ZONE_LEVEL_TABLE, type Sector3ZoneId } from './zones.data';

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
