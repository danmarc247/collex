/** The readout of the proving bay in the outposts, shown only while the player stands in the bay. */
import type { Sim } from '../../sim/sim';
import {
  getProvingTelemetry,
  isInsideProvingBay,
  type ProvingAilment,
  type ProvingBayState,
  type ProvingMode,
} from '../../sim/systems/provingBay';
import type { ProvingReadoutState } from '../hud/state';

interface SimWithProving {
  readonly provingBay?: ProvingBayState | null;
  readonly proving?: ProvingReadoutState | null;
}

const NO_AILMENTS: readonly ProvingAilment[] = Object.freeze([]);

function sameAilments(a: readonly ProvingAilment[], b: readonly ProvingAilment[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function createProvingFeed() {
  let shown: ProvingReadoutState | null = null;
  let lastBay: ProvingBayState | null = null;
  let lastTick = -1;
  let lastMode: ProvingMode | null = null;
  let lastHits = -1;
  let lastDamage = -1;
  let lastPeakCrit = -1;
  let lastProcs = -1;
  let lastDps = -1;
  let lastAilments = NO_AILMENTS;
  /** The finished readout a simulation without a bay hands over. */
  let lastSource: ProvingReadoutState | null = null;

  const reset = (): void => {
    shown = null;
    lastBay = null;
    lastTick = -1;
    lastMode = null;
    lastHits = -1;
    lastDamage = -1;
    lastPeakCrit = -1;
    lastProcs = -1;
    lastDps = -1;
    lastAilments = NO_AILMENTS;
    lastSource = null;
  };

  const readBay = (bay: ProvingBayState): void => {
    // Damage per second and ailments run out with time, so they are read again on every tick.
    const mayDecay = (bay.damageSamples.length > 0 || lastAilments.length > 0) && lastTick !== bay.tick;
    if (
      shown !== null &&
      lastBay === bay &&
      lastMode === bay.mode &&
      lastHits === bay.totalHits &&
      lastDamage === bay.totalDamage &&
      lastPeakCrit === bay.peakCrit &&
      lastProcs === bay.totalAilmentProcs &&
      !mayDecay
    ) {
      return;
    }
    const now = getProvingTelemetry(bay);
    const same =
      shown !== null &&
      lastBay === bay &&
      lastMode === bay.mode &&
      lastHits === now.totalHits &&
      lastDamage === now.totalDamage &&
      lastPeakCrit === now.peakCrit &&
      lastProcs === now.totalAilmentProcs &&
      lastDps === now.rollingDps &&
      sameAilments(lastAilments, now.activeAilments);
    lastBay = bay;
    lastTick = bay.tick;
    lastMode = bay.mode;
    lastHits = now.totalHits;
    lastDamage = now.totalDamage;
    lastPeakCrit = now.peakCrit;
    lastProcs = now.totalAilmentProcs;
    lastDps = now.rollingDps;
    lastAilments = now.activeAilments;
    if (!same) shown = Object.freeze({ ...now, mode: bay.mode });
  };

  const leave = (): void => {
    if (shown !== null || lastSource !== null) reset();
  };

  return {
    /** `inOutpost`: outside the outposts there is no readout. */
    read(sim: Sim, player: { x: number; z: number }, inOutpost: boolean): ProvingReadoutState | null {
      const { provingBay, proving } = sim as unknown as SimWithProving;
      const bay = provingBay ?? null;
      const direct = proving ?? null;
      if (!inOutpost) {
        leave();
      } else if (bay !== null) {
        lastSource = null;
        if (bay.safety.inBay || isInsideProvingBay(bay, player.x, player.z)) readBay(bay);
        else if (shown !== null) reset();
      } else if (direct === null || ('safety' in direct && !direct.safety.inBay)) {
        leave();
      } else if (direct !== lastSource) {
        lastSource = direct;
        shown = direct;
      }
      return shown;
    },
    reset,
  };
}
