import { SECTOR_CATALOG } from '../../shared/sectorCatalog';
import { getSectorModule } from '../content/registry';
import type { Sim } from '../world/sim';
import { Clock } from '../world/traits';
import { liveSector1States } from './flow/sector1/state';
import { liveSector2States } from './flow/sector2/state';
import { liveSector3States } from './flow/sector3/state';
import { must, run } from './internal';
import { lateNextFloor, lateProgress, lateZone } from './lateSectorProgress';
import { lateSectorRun } from './lateSectorRun';
import { deriveFloorSeed, type SectorFloorDescentState } from './sectorFloorDescent';
import { getFloorCheckpoint, SECTOR1_ZONE_IDS } from './sectorProgress';
import { previewZoneRunSeed } from './zoneRuns';

/** Forecast only. Never open a run, change a checkpoint or consume simulation randomness. */
export function earlyFloor(sim: Sim, target: string) {
  function forecast(
    zone: string,
    sector: string,
    descent: SectorFloorDescentState | null | undefined,
    resume: () => number,
  ) {
    if (sim.level.theme !== 'hub') {
      if (!descent || descent.zoneId !== zone || descent.currentFloor >= descent.totalFloors) return null;
      const floor = descent.currentFloor + 1;
      return { zone, floor, seed: deriveFloorSeed(descent.zoneSeed, floor) };
    }
    const floor = resume();
    const seed = previewZoneRunSeed(
      sim,
      zone,
      must(sim.world.get(Clock)).seed,
      `${sector}:${zone}:${run(sim.world).sectorsCleared}`,
    );
    return { zone, floor, seed: deriveFloorSeed(seed, floor) };
  }
  const first = SECTOR1_ZONE_IDS.find((id) => id === target);
  if (first) {
    const state = liveSector1States.get(sim.world);
    return forecast(first, 'sector1', state?.descent, () =>
      state ? getFloorCheckpoint(state.progress, first) : 1,
    );
  }
  const second = SECTOR_CATALOG[2].zoneTilesets.find((id) => id === target);
  if (second) {
    const state = liveSector2States.get(sim.world);
    return forecast(second, 'sector2', state?.descent, () => state?.progress.floorCheckpoints[second] ?? 1);
  }
  const third = SECTOR_CATALOG[3].zoneTilesets.find((id) => id === target);
  if (third) {
    const state = liveSector3States.get(sim.world);
    return forecast(third, 'sector3', state?.descent, () => state?.progress.floorCheckpoints[third] ?? 1);
  }
  const late = lateZone(target);
  if (!late || !getSectorModule(late.sectorId)) return null;
  return forecast(late.id, late.sectorId, lateSectorRun(sim)?.descent, () =>
    lateNextFloor(lateProgress(sim, late.sectorId), late),
  );
}
