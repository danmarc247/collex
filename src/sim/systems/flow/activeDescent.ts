/** Which Zone is running, in Sectors I to III. */
import type { Sim } from '../../world/sim';
import { liveSector1States, liveSector2States, liveSector3States } from '../flowState';
import type { SectorFloorDescentState } from '../sectorFloorDescent';

/** The floor descent of the zone the player is in, whichever sector it belongs to, or `null` outside one. */
export function getActiveFloorDescent(sim: Sim): SectorFloorDescentState | null {
  for (const live of [liveSector1States, liveSector2States, liveSector3States]) {
    const s = live.get(sim.world);
    if (s?.activeZoneId && s.descent) return s.descent;
  }
  return null;
}
