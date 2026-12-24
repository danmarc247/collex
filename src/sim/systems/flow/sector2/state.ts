import type { Sector2ProgressContract, Sector2ProgressionOps } from '../../../content/contracts';
import { getSectorOps } from '../../../content/registry';
import type { Sim } from '../../../world/sim';
import { registerSector2SaveBridge } from '../../saveBridges/liveBridges';
import type { ExtendedSaveData } from '../../saveBridges/types';
import type { LiveSector2State } from './types';

export function requireSector2Ops(): Sector2ProgressionOps {
  const ops = getSectorOps<Sector2ProgressionOps>('sector2');
  if (!ops) {
    throw new Error('Sector 2 progression ops are not registered.');
  }
  return ops;
}

export const liveSector2States = new WeakMap<object, LiveSector2State>();

export function setSector2Progress(sim: Sim, state: LiveSector2State, next: Sector2ProgressContract): void {
  state.progress = next;
  (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = next;
}

export function ensureSector2State(sim: Sim): LiveSector2State {
  let state = liveSector2States.get(sim.world);
  if (!state) {
    const ops2 = requireSector2Ops();
    const initialProgress =
      (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress ??
      ops2.createProgressState();
    state = {
      progress: initialProgress,
      descent: null,
      activeZoneId: null,
      zoneLevel: null,
      bossLevel: null,
      bossEntity: null,
      transitioningSector2: false,
      pendingDifficultyProfile: null,
      pendingZoneLevel: null,
      pendingZoneId: null,
      dirty: false,
      lastDescentEvents: [],
    };
    liveSector2States.set(sim.world, state);
    (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = initialProgress;
    const captured = state;
    registerSector2SaveBridge(
      sim.world,
      () => ({
        sector2Progress: structuredClone(captured.progress),
        dirty: captured.dirty,
      }),
      (save: ExtendedSaveData) => {
        const ops = requireSector2Ops();
        const raw = save.sector2Progress ?? save.sectorProgressById?.sector2;
        captured.progress = raw ? ops.parseProgressOrDefault(raw) : ops.createProgressState();
        captured.dirty = true;
        (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = captured.progress;
        return captured.progress;
      },
    );
  }
  return state;
}
