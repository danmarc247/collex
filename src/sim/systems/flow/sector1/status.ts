/** What Sector I shows of itself: progress, the floors of the running Zone, the values for the HUD. */
import type { Sim } from '../../../world/sim';
import { ensureSector1State } from '../../flowState';
import type { SectorFloorDescentState } from '../../sectorFloorDescent';
import type { SectorProgressState } from '../../sectorProgress';

/** Returns current Sector 1 zone progression state for `sim`. */
export function getSector1Progress(sim: Sim): SectorProgressState {
  return ensureSector1State(sim).progress;
}

/** Returns the active Sector 1 floor descent state, or `null` when not inside a Sector 1 zone. */
export function getSector1FloorDescent(sim: Sim): SectorFloorDescentState | null {
  return ensureSector1State(sim).descent;
}
