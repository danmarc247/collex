/** Sequential zone unlock rules and fixed/dynamic zone & boss level resolution. */
import { BOSS_LEVEL_DELTA } from '../../enemies';
import type { HubId } from '../../level/hubs/types';
import { isZoneEntryCleared } from './gate';
import type { LevelResolveOptions, SectorProgressConfig, SectorProgressStateBase } from './types';

/**
 * Resolves the active Zone Level for a zone:
 * - Campaign pass (`dynamicScaling !== true`): strictly fixed canonical level.
 * - Post-15-Zones dynamic scaling (`dynamicScaling === true`): scales to `playerLevel` (clamped `>= 1`).
 */
export function resolveZoneLevelFor<Z extends string>(
  fixedLevels: Readonly<Record<Z, number>>,
  zoneId: Z,
  options: LevelResolveOptions = {},
): number {
  if (
    options.dynamicScaling === true &&
    options.playerLevel !== undefined &&
    Number.isFinite(options.playerLevel)
  ) {
    return Math.max(1, Math.floor(options.playerLevel));
  }
  return fixedLevels[zoneId];
}

/**
 * Resolves the Local Boss spawn level (`activeZoneLevel + BOSS_LEVEL_DELTA`).
 */
export function resolveBossLevelFor<Z extends string>(
  fixedLevels: Readonly<Record<Z, number>>,
  zoneId: Z,
  options: LevelResolveOptions = {},
): number {
  return resolveZoneLevelFor(fixedLevels, zoneId, options) + BOSS_LEVEL_DELTA;
}

/**
 * Sequential zone unlock check: requires entry hub authorization (when configured) and
 * every preceding zone in `config.zoneIds` to be cleared.
 */
export function isZoneUnlockedFor<Z extends string, H extends HubId, S extends SectorProgressStateBase<Z>>(
  config: SectorProgressConfig<Z, H, S>,
  state: S,
  zoneId: Z,
): boolean {
  if (config.entryHub && !config.readGate(state).entryAuthorized) {
    return false;
  }
  const idx = config.zoneIds.indexOf(zoneId);
  if (idx < 0) return false;
  for (let i = 0; i < idx; i++) {
    const prevId = config.zoneIds[i];
    if (prevId && !isZoneEntryCleared(state.zones[prevId], config.requireBossDefeatedForClearance)) {
      return false;
    }
  }
  return true;
}
