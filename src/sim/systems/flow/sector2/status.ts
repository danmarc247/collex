/** What Sector II shows of itself: progress, the floors of the running Zone, the values for the HUD. */
import type { Sector2ProgressContract } from '../../../content/contracts';
import type { Sim } from '../../../world/sim';
import { ensureSector2State, requireSector2Ops, type Sector2HudSnapshot } from '../../flowState';
import { getSectorFloorDescentHudSnapshot, type SectorFloorDescentState } from '../../sectorFloorDescent';

/** Returns current Sector 2 zone progression state for `sim`. */
export function getSector2Progress(sim: Sim): Sector2ProgressContract {
  return ensureSector2State(sim).progress;
}

/** Returns the active Sector 2 floor descent state, or `null` when not inside a Sector 2 zone. */
export function getSector2FloorDescent(sim: Sim): SectorFloorDescentState | null {
  return ensureSector2State(sim).descent;
}

/** Returns the read-only Sector 2 HUD snapshot for `sim`. */
export function getSector2HudSnapshot(sim: Sim): Sector2HudSnapshot {
  const s2 = ensureSector2State(sim);
  return {
    progress: requireSector2Ops().getOverview(s2.progress),
    activeZoneId: s2.activeZoneId,
    zoneLevel: s2.zoneLevel,
    bossLevel: s2.bossLevel,
    descent: s2.descent ? getSectorFloorDescentHudSnapshot(s2.descent) : null,
    bossActive: s2.bossEntity !== null && s2.descent?.floorStatus === 'boss_active',
  };
}
