/** What Sector I shows of itself: progress, the floors of the running Zone, the values for the HUD. */
import type { Sim } from '../../../sim';
import { ensureSector1State, type Sector1HudSnapshot } from '../../flowState';
import { getSectorFloorDescentHudSnapshot, type SectorFloorDescentState } from '../../sectorFloorDescent';
import { getSector1Overview, type SectorProgressState } from '../../sectorProgress';

/** Returns current Sector 1 zone progression state for `sim`. */
export function getSector1Progress(sim: Sim): SectorProgressState {
  return ensureSector1State(sim).progress;
}

/** Returns the active Sector 1 floor descent state, or `null` when not inside a Sector 1 zone. */
export function getSector1FloorDescent(sim: Sim): SectorFloorDescentState | null {
  return ensureSector1State(sim).descent;
}

/** Returns the read-only Sector 1 HUD snapshot for `sim`. */
export function getSector1HudSnapshot(sim: Sim): Sector1HudSnapshot {
  const s1 = ensureSector1State(sim);
  return {
    progress: getSector1Overview(s1.progress),
    activeZoneId: s1.activeZoneId,
    descent: s1.descent ? getSectorFloorDescentHudSnapshot(s1.descent) : null,
    unlockedLoreIds: [...s1.unlockedLoreIds],
    bossActive: s1.bossEntity !== null && s1.descent?.floorStatus === 'boss_active',
  };
}
