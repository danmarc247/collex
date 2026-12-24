/** Adapt live progress to the original named fields while other sectors use the record maps. */

import type { Outpost2HubStateContract, Sector2ProgressContract } from '../content/contracts';
import type { Sector3ProgressContract } from '../content/sector3Contracts';
import type { Sim } from '../sim';
import type { SectorProgressState } from '../systems/sectorProgress';
import { liveSector1Readers, liveSector2Readers, liveSector3Readers } from './liveBridges';
import { sectorProgressToSave } from './sector1Progress';
import { collectSectorRecords } from './sectorRecords';
import type { ExtendedSaveData, SaveExtras } from './types';

const dedupeIds = (ids: readonly string[]): string[] => [...new Set(ids)];

export function writeSectorRecords(base: ExtendedSaveData, sim: Sim, extras?: SaveExtras): void {
  const loaded = sim as Sim & {
    sector1Progress?: SectorProgressState;
    sector2Progress?: Sector2ProgressContract;
    sector3Progress?: Sector3ProgressContract;
  };
  const live1 = liveSector1Readers.get(sim.world)?.();
  const live2 = liveSector2Readers.get(sim.world)?.();
  const live3 = liveSector3Readers.get(sim.world)?.();
  // A Sector that is not played keeps the progress that the save brought.
  const sector2 = extras?.sector2Progress ?? (live2?.dirty ? live2.sector2Progress : loaded.sector2Progress);
  if (sector2 !== undefined) base.sector2Progress = structuredClone(sector2);
  const sector3 = extras?.sector3Progress ?? (live3?.dirty ? live3.sector3Progress : loaded.sector3Progress);
  if (sector3 !== undefined) base.sector3Progress = structuredClone(sector3);
  const transient = collectSectorRecords(sim, 'transient', extras?.sectorTransientStateById);
  if (Object.keys(transient).length > 0) base.sectorTransientStateById = transient;
  const outpost2Hub =
    extras?.outpost2Hub ?? (transient.sector2?.outpost2Hub as Outpost2HubStateContract | undefined);
  if (outpost2Hub !== undefined) base.outpost2Hub = structuredClone(outpost2Hub);
  const byId = collectSectorRecords(sim, 'progress', extras?.sectorProgressById);
  if (Object.keys(byId).length > 0) base.sectorProgressById = byId;

  const sector1 = live1?.dirty
    ? live1.sectorProgress
    : loaded.sector1Progress && sectorProgressToSave(loaded.sector1Progress);
  if (extras?.sectorProgress !== undefined || extras?.sector1Progress !== undefined) {
    if (extras.sectorProgress !== undefined) base.sectorProgress = structuredClone(extras.sectorProgress);
    if (extras.sector1Progress !== undefined) base.sector1Progress = structuredClone(extras.sector1Progress);
  } else if (sector1) {
    base.sectorProgress = structuredClone(sector1);
    base.sector1Progress = structuredClone(sector1);
  }
  const lore = extras?.unlockedLoreIds ?? live1?.unlockedLoreIds;
  const seen = extras?.seenBeatIds ?? live1?.seenBeatIds;
  if (lore && (lore.length || extras?.unlockedLoreIds)) base.unlockedLoreIds = dedupeIds(lore);
  if (seen && (seen.length || extras?.seenBeatIds)) base.seenBeatIds = dedupeIds(seen);
}
