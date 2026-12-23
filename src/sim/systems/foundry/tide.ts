import { angleDiff } from '../internal';
import { round4 } from './constants';

export const FERROFLUID_SURGE_PHASES = ['ebb', 'rising', 'high_surge', 'receding'] as const;
export type FerrofluidSurgePhase = (typeof FERROFLUID_SURGE_PHASES)[number];

export const FOUNDRY_SURGE_TIDE_TUNING = {
  ebbSteps: 180,
  risingSteps: 90,
  highSurgeSteps: 150,
  recedingSteps: 60,
  totalCycleSteps: 480,
  minSurgeLevel: 0.15,
  maxSurgeLevel: 1.0,
  minRadiusScale: 0.85,
  surgeRadiusScaleBonus: 0.55,
  baseMagneticCurrentStrength: 2.4,
  ebbMagneticCurrentStrength: 0.25,
} as const;

export interface FerrofluidSurgeState {
  tick: number;
  cycleIndex: number;
  cycleStep: number;
  phase: FerrofluidSurgePhase;
  phaseStep: number;
  phaseTotalSteps: number;
  stepsUntilNextPhase: number;
  surgeLevel: number;
  activeRadiusScale: number;
  magneticCurrentAngleRad: number;
  magneticCurrentStrength: number;
  telegraphActive: boolean;
}

// ============================================================================
// Deterministic Fixed-Step Ferrofluid Surge Tides
// ============================================================================

/** Pure closed-form computation of the ferrofluid surge tide at any deterministic step index. */
export function sampleFerrofluidSurgeAt(stepIndex: number): FerrofluidSurgeState {
  const t = FOUNDRY_SURGE_TIDE_TUNING;
  const normalizedTick = Math.max(0, Math.floor(stepIndex));
  const cycleIndex = Math.floor(normalizedTick / t.totalCycleSteps);
  const cycleStep = normalizedTick % t.totalCycleSteps;

  let phase: FerrofluidSurgePhase;
  let phaseStep: number;
  let phaseTotalSteps: number;
  let surgeLevel: number;
  let magneticCurrentStrength: number;

  const risingStart = t.ebbSteps;
  const highStart = risingStart + t.risingSteps;
  const recedingStart = highStart + t.highSurgeSteps;

  if (cycleStep < risingStart) {
    phase = 'ebb';
    phaseStep = cycleStep;
    phaseTotalSteps = t.ebbSteps;
    surgeLevel = t.minSurgeLevel;
    magneticCurrentStrength = t.ebbMagneticCurrentStrength;
  } else if (cycleStep < highStart) {
    phase = 'rising';
    phaseStep = cycleStep - risingStart;
    phaseTotalSteps = t.risingSteps;
    const ratio = (phaseStep + 1) / phaseTotalSteps;
    surgeLevel = t.minSurgeLevel + (t.maxSurgeLevel - t.minSurgeLevel) * ratio;
    magneticCurrentStrength =
      t.ebbMagneticCurrentStrength + (t.baseMagneticCurrentStrength - t.ebbMagneticCurrentStrength) * ratio;
  } else if (cycleStep < recedingStart) {
    phase = 'high_surge';
    phaseStep = cycleStep - highStart;
    phaseTotalSteps = t.highSurgeSteps;
    surgeLevel = t.maxSurgeLevel;
    magneticCurrentStrength = t.baseMagneticCurrentStrength;
  } else {
    phase = 'receding';
    phaseStep = cycleStep - recedingStart;
    phaseTotalSteps = t.recedingSteps;
    const ratio = (phaseStep + 1) / phaseTotalSteps;
    surgeLevel = t.maxSurgeLevel - (t.maxSurgeLevel - t.minSurgeLevel) * ratio;
    magneticCurrentStrength =
      t.baseMagneticCurrentStrength - (t.baseMagneticCurrentStrength - t.ebbMagneticCurrentStrength) * ratio;
  }

  // Current direction rotates deterministically by 90 degrees (+PI/2) each surge cycle.
  const angle = angleDiff((cycleIndex % 4) * (Math.PI / 2) + Math.PI / 4, 0);
  const roundedLevel = round4(surgeLevel);

  return {
    tick: normalizedTick,
    cycleIndex,
    cycleStep,
    phase,
    phaseStep,
    phaseTotalSteps,
    stepsUntilNextPhase: phaseTotalSteps - phaseStep,
    surgeLevel: roundedLevel,
    activeRadiusScale: round4(t.minRadiusScale + t.surgeRadiusScaleBonus * roundedLevel),
    magneticCurrentAngleRad: round4(angle),
    magneticCurrentStrength: round4(magneticCurrentStrength),
    telegraphActive: phase === 'rising',
  };
}

/** Creates an initialized ferrofluid surge tide state at an optional step offset. */
export function createFerrofluidSurgeState(initialStep = 0): FerrofluidSurgeState {
  return sampleFerrofluidSurgeAt(initialStep);
}

/** Advances the ferrofluid surge tide by 1 fixed step (1/60 s). */
export function stepFerrofluidSurgeTide(surge: FerrofluidSurgeState): {
  phaseChanged: boolean;
  previousPhase: FerrofluidSurgePhase;
} {
  const previousPhase = surge.phase;
  const next = sampleFerrofluidSurgeAt(surge.tick + 1);
  Object.assign(surge, next);
  return {
    phaseChanged: next.phase !== previousPhase,
    previousPhase,
  };
}
