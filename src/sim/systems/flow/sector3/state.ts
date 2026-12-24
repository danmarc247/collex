import { getSectorOps } from '../../../content/registry';
import type { Sector3ProgressContract, Sector3ProgressionOps } from '../../../content/sector3Contracts';
import type { Sim } from '../../../world/sim';
import { registerSector3SaveBridge } from '../../saveBridges/liveBridges';
import type { ExtendedSaveData } from '../../saveBridges/types';
import type { LiveSector3State } from './types';

export function requireSector3Ops(): Sector3ProgressionOps {
  const ops = getSectorOps<Sector3ProgressionOps>('sector3');
  if (!ops) {
    throw new Error('Sector 3 progression ops are not registered.');
  }
  return ops;
}

export const liveSector3States = new WeakMap<object, LiveSector3State>();

export function setSector3Progress(sim: Sim, state: LiveSector3State, next: Sector3ProgressContract): void {
  state.progress = next;
  (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = next;
}

export function ensureSector3State(sim: Sim): LiveSector3State {
  let state = liveSector3States.get(sim.world);
  if (!state) {
    const ops3 = requireSector3Ops();
    const initialProgress =
      (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress ??
      ops3.createProgressState();
    state = {
      progress: initialProgress,
      descent: null,
      activeZoneId: null,
      zoneLevel: null,
      bossLevel: null,
      bossEntity: null,
      transitioningSector3: false,
      pendingDifficultyProfile: null,
      pendingZoneLevel: null,
      dirty: false,
      lastDescentEvents: [],
    };
    liveSector3States.set(sim.world, state);
    (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = initialProgress;
    const captured = state;
    registerSector3SaveBridge(
      sim.world,
      () => ({
        sector3Progress: structuredClone(captured.progress),
        dirty: captured.dirty,
      }),
      (save: ExtendedSaveData) => {
        const ops = requireSector3Ops();
        const raw = save.sector3Progress ?? save.sectorProgressById?.sector3;
        captured.progress = raw ? ops.parseProgressOrDefault(raw) : ops.createProgressState();
        captured.dirty = true;
        (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = captured.progress;
        return captured.progress;
      },
    );
  }
  return state;
}

/** Authorizes Outpost III (`hub_gallery`) entry on `sim`'s Sector 3 progression, unlocking `bloom_gallery`. */
export function authorizeSector3Outpost3(sim: Sim): Sector3ProgressContract {
  const s3 = ensureSector3State(sim);
  const next = requireSector3Ops().authorizeOutpost3(s3.progress);
  if (next !== s3.progress) {
    setSector3Progress(sim, s3, next);
    s3.dirty = true;
  }
  return s3.progress;
}
