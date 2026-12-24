import type { Sim } from '../../../world/sim';
import { registerSector1SaveBridge } from '../../saveBridges/liveBridges';
import { sectorProgressFromSave, sectorProgressToSave } from '../../saveBridges/sector1Progress';
import type { ExtendedSaveData } from '../../saveBridges/types';
import { createSectorProgressState, type SectorProgressState } from '../../sectorProgress';
import type { LiveSector1State } from './types';

export const liveSector1States = new WeakMap<object, LiveSector1State>();

export function recordLoreId(state: LiveSector1State, loreId: string): void {
  if (loreId && !state.unlockedLoreIds.includes(loreId)) {
    state.unlockedLoreIds.push(loreId);
    state.dirty = true;
  }
}

export function setSector1Progress(sim: Sim, state: LiveSector1State, next: SectorProgressState): void {
  state.progress = next;
  (sim as Sim & { sector1Progress?: SectorProgressState }).sector1Progress = next;
}

export function ensureSector1State(sim: Sim): LiveSector1State {
  let state = liveSector1States.get(sim.world);
  if (!state) {
    const initialProgress =
      (sim as Sim & { sector1Progress?: SectorProgressState }).sector1Progress ?? createSectorProgressState();
    state = {
      progress: initialProgress,
      descent: null,
      activeZoneId: null,
      bossEntity: null,
      transitioningSector1: false,
      pendingDifficultyProfile: null,
      dirty: false,
      unlockedLoreIds: [],
      seenBeatIds: [],
      lastDescentEvents: [],
    };
    liveSector1States.set(sim.world, state);
    (sim as Sim & { sector1Progress?: SectorProgressState }).sector1Progress = initialProgress;
    const captured = state;
    registerSector1SaveBridge(
      sim.world,
      () => ({
        sectorProgress: sectorProgressToSave(captured.progress),
        unlockedLoreIds: [...captured.unlockedLoreIds],
        seenBeatIds: [...captured.seenBeatIds],
        dirty: captured.dirty,
      }),
      (save: ExtendedSaveData) => {
        setSector1Progress(
          sim,
          captured,
          sectorProgressFromSave(save.sectorProgress ?? save.sector1Progress),
        );
        captured.unlockedLoreIds = save.unlockedLoreIds ? [...save.unlockedLoreIds] : [];
        captured.seenBeatIds = save.seenBeatIds ? [...save.seenBeatIds] : [];
        captured.dirty = true;
        return captured.progress;
      },
    );
  }
  return state;
}
