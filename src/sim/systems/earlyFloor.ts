import type { Sim } from '../world/sim';
import { Clock } from '../world/traits';
import { liveSector1States } from './flow/sector1/state';
import { must, run } from './internal';
import { deriveFloorSeed } from './sectorFloorDescent';
import { getFloorCheckpoint, SECTOR1_ZONE_IDS } from './sectorProgress';
import { previewZoneRunSeed } from './zoneRuns';

/** Forecast the next Sector I floor without starting a run or consuming any loot or simulation RNG. */
export function earlyFloor(sim: Sim, target: string) {
  const zone = SECTOR1_ZONE_IDS.find((id) => id === target);
  if (!zone) return null;
  const state = liveSector1States.get(sim.world);
  const descent = state?.descent;
  if (sim.level.theme !== 'hub') {
    if (!descent || descent.zoneId !== zone || descent.currentFloor >= descent.totalFloors) return null;
    const floor = descent.currentFloor + 1;
    return { zone, floor, seed: deriveFloorSeed(descent.zoneSeed, floor) };
  }
  const floor = state ? getFloorCheckpoint(state.progress, zone) : 1;
  const seed = previewZoneRunSeed(
    sim,
    zone,
    must(sim.world.get(Clock)).seed,
    `sector1:${zone}:${run(sim.world).sectorsCleared}`,
  );
  return { zone, floor, seed: deriveFloorSeed(seed, floor) };
}
