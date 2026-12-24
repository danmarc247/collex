/** What Sector III shows of itself: progress, the floors of the running Zone, the values for the HUD. */
import type { Sector3ProgressContract } from '../../../content/sector3Contracts';
import type { Sim } from '../../../world/sim';
import { ensureSector3State, requireSector3Ops, type Sector3HudSnapshot } from '../../flowState';
import { getSectorFloorDescentHudSnapshot, type SectorFloorDescentState } from '../../sectorFloorDescent';

/** Returns current Sector 3 zone progression state for `sim`. */
export function getSector3Progress(sim: Sim): Sector3ProgressContract {
  return ensureSector3State(sim).progress;
}

/** Returns the active Sector 3 floor descent state, or `null` when not inside a Sector 3 zone. */
export function getSector3FloorDescent(sim: Sim): SectorFloorDescentState | null {
  return ensureSector3State(sim).descent;
}

/** Returns the read-only Sector 3 HUD snapshot for `sim`. */
export function getSector3HudSnapshot(sim: Sim): Sector3HudSnapshot {
  const s3 = ensureSector3State(sim);
  return {
    progress: requireSector3Ops().getOverview(s3.progress),
    activeZoneId: s3.activeZoneId,
    zoneLevel: s3.zoneLevel,
    bossLevel: s3.bossLevel,
    descent: s3.descent ? getSectorFloorDescentHudSnapshot(s3.descent) : null,
    bossActive: s3.bossEntity !== null && s3.descent?.floorStatus === 'boss_active',
  };
}
