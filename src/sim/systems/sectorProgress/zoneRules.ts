/** Which Zone may be entered. */
import type { SectorProgressState } from './types';
import { SECTOR1_ZONE_IDS, type Sector1ZoneId } from './zones.data';

/**
 * Sequential Sector 1 zone unlock check:
 * - `corroded_noir` is unlocked initially.
 * - `subdeck_media` unlocks only after `corroded_noir` is `'cleared'`.
 * - `cyanotype_vault` unlocks only after `subdeck_media` (and prior zones) are `'cleared'`.
 */
export function isZoneUnlocked(state: SectorProgressState, zoneId: Sector1ZoneId): boolean {
  const idx = SECTOR1_ZONE_IDS.indexOf(zoneId);
  if (idx < 0) return false;
  for (let i = 0; i < idx; i++) {
    const prevId = SECTOR1_ZONE_IDS[i];
    if (prevId && state.zones[prevId].status !== 'cleared') {
      return false;
    }
  }
  return true;
}
