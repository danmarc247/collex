/** Creates the bay, changes the setup and resets it. */

import type { SimEvent } from '../../world/events';
import type {
  ProvingBayBounds,
  ProvingBayEvent,
  ProvingBayOptions,
  ProvingBaySafetyFlags,
  ProvingBayState,
} from '../../world/provingBay';
import { PROVING_BAY_CONSTANTS, PROVING_MODE_SPECS, type ProvingMode } from '../../world/provingModes.data';
import { restoreTarget, spawnTargetsForMode } from './targets';
import { clearTelemetryCounters, emitTelemetryEvent, pushEvent, refreshProvingTelemetry } from './telemetry';
import { emptyAilmentRecord } from './values';

export function buildSafetyFlags(inBay: boolean, rapidEnergyRestore: boolean): ProvingBaySafetyFlags {
  return Object.freeze({
    inBay,
    noStimConsumption: inBay,
    noDeathPenalty: inBay,
    noScripLoss: inBay,
    rapidEnergyRestore,
  });
}

/** Creates a deterministic Proving Bay simulation state. */
export function createProvingBay(options?: ProvingBayOptions): ProvingBayState {
  const mode = options?.initialMode ?? 'single_standin';
  const center = options?.center
    ? Object.freeze({ x: options.center.x, z: options.center.z })
    : PROVING_BAY_CONSTANTS.defaultCenter;
  const half = options?.halfExtents ?? PROVING_BAY_CONSTANTS.defaultHalfExtents;
  const bounds: ProvingBayBounds = options?.bounds
    ? Object.freeze({ ...options.bounds })
    : Object.freeze({
        minX: center.x - half.x,
        maxX: center.x + half.x,
        minZ: center.z - half.z,
        maxZ: center.z + half.z,
      });
  const entrance = options?.entrance
    ? Object.freeze({ x: options.entrance.x, z: options.entrance.z })
    : options?.center || options?.bounds
      ? Object.freeze({ x: bounds.minX, z: (bounds.minZ + bounds.maxZ) / 2 })
      : PROVING_BAY_CONSTANTS.defaultEntrance;

  const bay: ProvingBayState = {
    seed: (options?.seed ?? 1) | 0,
    tick: 0,
    mode,
    center,
    bounds,
    entrance,
    targets: spawnTargetsForMode(mode, center),
    idleSteps: 0,
    damageSamples: [],
    peakCrit: 0,
    totalHits: 0,
    totalCritHits: 0,
    totalDamage: 0,
    ailmentProcs: emptyAilmentRecord(),
    totalAilmentProcs: 0,
    wasInsideBay: false,
    rapidEnergyRestore: false,
    safety: buildSafetyFlags(false, false),
    pendingEvents: [],
    events: [],
  };
  refreshProvingTelemetry(bay);
  return bay;
}

/** Checks whether a world coordinate `(x, z)` lies inside the Proving Bay safety zone. */
export function isInsideProvingBay(bay: ProvingBayState, x: number, z: number): boolean {
  return x >= bay.bounds.minX && x <= bay.bounds.maxX && z >= bay.bounds.minZ && z <= bay.bounds.maxZ;
}

/** Selects one of the 3 proving configurations and immediately spawns fresh targets. */
export function selectProvingMode(
  bay: ProvingBayState,
  mode: ProvingMode,
  simEvents?: SimEvent[],
): readonly ProvingBayEvent[] {
  bay.mode = mode;
  bay.targets = spawnTargetsForMode(mode, bay.center);
  bay.idleSteps = 0;
  clearTelemetryCounters(bay);

  const modeEv: ProvingBayEvent = {
    type: 'provingModeChanged',
    tick: bay.tick,
    mode,
    targetCount: bay.targets.length,
  };
  const resetEv: ProvingBayEvent = {
    type: 'provingReset',
    tick: bay.tick,
    reason: 'mode_change',
    mode,
  };
  const telEv = emitTelemetryEvent(bay, refreshProvingTelemetry(bay));
  pushEvent(bay, modeEv);
  pushEvent(bay, resetEv);
  pushEvent(bay, telEv);

  if (simEvents) {
    simEvents.push({
      type: 'bark',
      speaker: 'PROVING-04',
      line: `Calibration array configured: ${PROVING_MODE_SPECS[mode].label}.`,
    });
  }

  return [modeEv, resetEv, telEv];
}

/** Alias for `selectProvingMode`. */
export const setProvingMode = selectProvingMode;

/**
 * Instantly resets proving bay targets (full HP, full shield, cleared ailments, zero idle timer).
 * Clears telemetry counters by default unless `preserveTelemetry` is true.
 */
export function resetProvingBay(
  bay: ProvingBayState,
  options?: { readonly preserveTelemetry?: boolean },
  simEvents?: SimEvent[],
): readonly ProvingBayEvent[] {
  for (const target of bay.targets) {
    restoreTarget(target);
  }
  bay.idleSteps = 0;
  if (!options?.preserveTelemetry) {
    clearTelemetryCounters(bay);
  }

  const resetEv: ProvingBayEvent = {
    type: 'provingReset',
    tick: bay.tick,
    reason: 'console_reset',
    mode: bay.mode,
  };
  const telEv = emitTelemetryEvent(bay, refreshProvingTelemetry(bay));
  pushEvent(bay, resetEv);
  pushEvent(bay, telEv);

  if (simEvents) {
    simEvents.push({
      type: 'bark',
      speaker: 'PROVING-04',
      line: 'Proving targets recalibrated to baseline integrity.',
    });
  }

  return [resetEv, telEv];
}
