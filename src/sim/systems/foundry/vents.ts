import { angleDiff, clamp } from '../internal';
import { round4 } from './constants';

export const SLAG_VENT_PHASES = ['idle', 'telegraph', 'erupting', 'cooldown'] as const;
export type SlagVentPhase = (typeof SLAG_VENT_PHASES)[number];

export type SlagVentShape = 'radial' | 'cone';

export const SLAG_VENT_DEFAULT_TUNING = {
  idleSteps: 120,
  telegraphSteps: 60,
  activeSteps: 24,
  cooldownSteps: 36,
  radius: 2.8,
  coneHalfAngleRad: Math.PI / 4,
  pulseDamagePerStep: 1.4,
  thermalHeatSpikePerStep: 2.2,
  knockbackStrength: 2.6,
} as const;

export interface SlagFurnaceVentSpec {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly shape: SlagVentShape;
  readonly directionRad: number;
  readonly coneHalfAngleRad: number;
  readonly idleSteps: number;
  readonly telegraphSteps: number;
  readonly activeSteps: number;
  readonly cooldownSteps: number;
  readonly phaseOffsetSteps: number;
  readonly pulseDamagePerStep: number;
  readonly thermalHeatSpikePerStep: number;
  readonly knockbackStrength: number;
}

export interface SlagVentState {
  readonly spec: SlagFurnaceVentSpec;
  cycleStep: number;
  readonly cycleTotalSteps: number;
  phase: SlagVentPhase;
  phaseStep: number;
  phaseTotalSteps: number;
  telegraphProgress: number;
  eruptingProgress: number;
  stepsUntilEruption: number;
  eruptionCount: number;
  justTelegraphed: boolean;
  justErupted: boolean;
}

// ============================================================================
// Telegraphed Slag Furnace Vent Pulses
// ============================================================================

/** Creates a slag furnace vent spec with sensible deterministic defaults. */
export function createSlagVentSpec(
  overrides: Partial<SlagFurnaceVentSpec> & Pick<SlagFurnaceVentSpec, 'id' | 'x' | 'z'>,
): SlagFurnaceVentSpec {
  return {
    id: overrides.id,
    x: overrides.x,
    z: overrides.z,
    radius: overrides.radius ?? SLAG_VENT_DEFAULT_TUNING.radius,
    shape: overrides.shape ?? 'radial',
    directionRad: overrides.directionRad ?? 0,
    coneHalfAngleRad: overrides.coneHalfAngleRad ?? SLAG_VENT_DEFAULT_TUNING.coneHalfAngleRad,
    idleSteps: overrides.idleSteps ?? SLAG_VENT_DEFAULT_TUNING.idleSteps,
    telegraphSteps: overrides.telegraphSteps ?? SLAG_VENT_DEFAULT_TUNING.telegraphSteps,
    activeSteps: overrides.activeSteps ?? SLAG_VENT_DEFAULT_TUNING.activeSteps,
    cooldownSteps: overrides.cooldownSteps ?? SLAG_VENT_DEFAULT_TUNING.cooldownSteps,
    phaseOffsetSteps: overrides.phaseOffsetSteps ?? 0,
    pulseDamagePerStep: overrides.pulseDamagePerStep ?? SLAG_VENT_DEFAULT_TUNING.pulseDamagePerStep,
    thermalHeatSpikePerStep:
      overrides.thermalHeatSpikePerStep ?? SLAG_VENT_DEFAULT_TUNING.thermalHeatSpikePerStep,
    knockbackStrength: overrides.knockbackStrength ?? SLAG_VENT_DEFAULT_TUNING.knockbackStrength,
  };
}

function evaluateVentAtCycleStep(
  spec: SlagFurnaceVentSpec,
  cycleStep: number,
): {
  phase: SlagVentPhase;
  phaseStep: number;
  phaseTotalSteps: number;
  telegraphProgress: number;
  eruptingProgress: number;
  stepsUntilEruption: number;
} {
  const telegraphStart = spec.idleSteps;
  const activeStart = telegraphStart + spec.telegraphSteps;
  const cooldownStart = activeStart + spec.activeSteps;

  if (cycleStep < telegraphStart) {
    return {
      phase: 'idle',
      phaseStep: cycleStep,
      phaseTotalSteps: spec.idleSteps,
      telegraphProgress: 0,
      eruptingProgress: 0,
      stepsUntilEruption: activeStart - cycleStep,
    };
  }
  if (cycleStep < activeStart) {
    const pStep = cycleStep - telegraphStart;
    return {
      phase: 'telegraph',
      phaseStep: pStep,
      phaseTotalSteps: spec.telegraphSteps,
      telegraphProgress: round4((pStep + 1) / Math.max(1, spec.telegraphSteps)),
      eruptingProgress: 0,
      stepsUntilEruption: activeStart - cycleStep,
    };
  }
  if (cycleStep < cooldownStart) {
    const pStep = cycleStep - activeStart;
    return {
      phase: 'erupting',
      phaseStep: pStep,
      phaseTotalSteps: spec.activeSteps,
      telegraphProgress: 0,
      eruptingProgress: round4((pStep + 1) / Math.max(1, spec.activeSteps)),
      stepsUntilEruption: 0,
    };
  }
  const pStep = cycleStep - cooldownStart;
  const total = spec.idleSteps + spec.telegraphSteps + spec.activeSteps + spec.cooldownSteps;
  return {
    phase: 'cooldown',
    phaseStep: pStep,
    phaseTotalSteps: spec.cooldownSteps,
    telegraphProgress: 0,
    eruptingProgress: 0,
    stepsUntilEruption: total - cycleStep + activeStart,
  };
}

/** Creates an initialized slag furnace vent state from a spec. */
export function createSlagVentState(spec: SlagFurnaceVentSpec): SlagVentState {
  const cycleTotalSteps = Math.max(
    1,
    spec.idleSteps + spec.telegraphSteps + spec.activeSteps + spec.cooldownSteps,
  );
  const rawOffset = Math.floor(spec.phaseOffsetSteps);
  const cycleStep = ((rawOffset % cycleTotalSteps) + cycleTotalSteps) % cycleTotalSteps;
  const evaluated = evaluateVentAtCycleStep(spec, cycleStep);

  return {
    spec,
    cycleStep,
    cycleTotalSteps,
    phase: evaluated.phase,
    phaseStep: evaluated.phaseStep,
    phaseTotalSteps: evaluated.phaseTotalSteps,
    telegraphProgress: evaluated.telegraphProgress,
    eruptingProgress: evaluated.eruptingProgress,
    stepsUntilEruption: evaluated.stepsUntilEruption,
    eruptionCount: 0,
    justTelegraphed: false,
    justErupted: false,
  };
}

/** Advances a slag furnace vent pulse state by 1 fixed step (1/60 s). */
export function stepSlagVent(vent: SlagVentState): void {
  const prevPhase = vent.phase;
  const nextCycleStep = (vent.cycleStep + 1) % vent.cycleTotalSteps;
  const evaluated = evaluateVentAtCycleStep(vent.spec, nextCycleStep);

  vent.cycleStep = nextCycleStep;
  vent.phase = evaluated.phase;
  vent.phaseStep = evaluated.phaseStep;
  vent.phaseTotalSteps = evaluated.phaseTotalSteps;
  vent.telegraphProgress = evaluated.telegraphProgress;
  vent.eruptingProgress = evaluated.eruptingProgress;
  vent.stepsUntilEruption = evaluated.stepsUntilEruption;
  vent.justTelegraphed = prevPhase !== 'telegraph' && evaluated.phase === 'telegraph';
  vent.justErupted = prevPhase !== 'erupting' && evaluated.phase === 'erupting';

  if (vent.justErupted) {
    vent.eruptionCount += 1;
  }
}

/** Checks whether a world point falls within a slag vent's radial or cone pulse area. */
export function evaluateSlagVentExposure(
  vent: SlagVentState,
  x: number,
  z: number,
): { inZone: boolean; distance: number; intensity: number } {
  const dx = x - vent.spec.x;
  const dz = z - vent.spec.z;
  const distance = Math.hypot(dx, dz);
  if (distance > vent.spec.radius) {
    return { inZone: false, distance: round4(distance), intensity: 0 };
  }

  if (vent.spec.shape === 'cone' && distance > 1e-4) {
    const angle = Math.atan2(dx, dz);
    const diff = Math.abs(angleDiff(angle, vent.spec.directionRad));
    if (diff > vent.spec.coneHalfAngleRad) {
      return { inZone: false, distance: round4(distance), intensity: 0 };
    }
  }

  const falloff = 1 - (distance / Math.max(0.1, vent.spec.radius)) * 0.45;
  return {
    inZone: true,
    distance: round4(distance),
    intensity: round4(clamp(falloff, 0.25, 1)),
  };
}
