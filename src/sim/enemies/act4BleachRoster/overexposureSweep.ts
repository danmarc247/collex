/** Capstone attack: four beams that are announced, sweep and hit. */

import { DEG, normalizeAngleRad, TAU } from '../../math/angles';
import { pointToSegmentDistance } from '../../math/segments';
import { ACT4_CAPSTONE_ATTACK_SPECS, ACT4_CAPSTONE_BOSS_SPEC, type Act4BossPhase } from './bosses.data';
import { ACT4_OVEREXPOSURE_BEAM_COUNT, ACT4_OVEREXPOSURE_TELEGRAPH_STEPS } from './constants';

export type Act4OverexposureSweepStage = 'telegraph' | 'firing' | 'recovery' | 'complete';

export interface Act4OverexposureRay {
  readonly index: 0 | 1 | 2 | 3;
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly widthMeters: number;
  readonly damage: number;
}

export interface Act4OverexposureSweepState {
  readonly stage: Act4OverexposureSweepStage;
  readonly phase: Act4BossPhase;
  readonly elapsedSteps: number;
  readonly telegraphSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly originX: number;
  readonly originY: number;
  readonly baseAngleRad: number;
  readonly sweepRateRadPerStep: number;
  readonly rangeMeters: number;
  readonly beamWidthMeters: number;
  readonly beamDamage: number;
  readonly beams: readonly Act4OverexposureRay[];
}

export interface Act4BeamTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface Act4BeamHitRecord {
  readonly targetId: string;
  readonly damage: number;
  readonly beamIndices: readonly number[];
}

export interface Act4OverexposureSweepStepResult {
  readonly state: Act4OverexposureSweepState;
  readonly firedThisStep: boolean;
  readonly hits: readonly Act4BeamHitRecord[];
}

function buildQuadOverexposureBeams(
  originX: number,
  originY: number,
  baseAngleRad: number,
  rangeMeters: number,
  widthMeters: number,
  damage: number,
): readonly Act4OverexposureRay[] {
  const indices: readonly [0, 1, 2, 3] = [0, 1, 2, 3];
  return indices.map((index) => {
    const angle = baseAngleRad + (index * TAU) / ACT4_OVEREXPOSURE_BEAM_COUNT;
    return {
      index,
      startX: Number(originX.toFixed(4)),
      startY: Number(originY.toFixed(4)),
      endX: Number((originX + Math.cos(angle) * rangeMeters).toFixed(4)),
      endY: Number((originY + Math.sin(angle) * rangeMeters).toFixed(4)),
      widthMeters,
      damage,
    };
  });
}

/** Creates the initial 1.5s (90-step) multi-stage overexposure quad-beam telegraph state. */
export function createAct4OverexposureSweepState(input: {
  readonly phase?: Act4BossPhase;
  readonly originX: number;
  readonly originY: number;
  readonly baseAngleRad?: number;
  readonly sweepRateRadPerStep?: number;
}): Act4OverexposureSweepState {
  const phase = input.phase ?? 1;
  const spec = ACT4_CAPSTONE_ATTACK_SPECS.overexposure_sweep;
  const phaseSpec = ACT4_CAPSTONE_BOSS_SPEC.phases[phase];
  const beamDamage = Math.round(
    ACT4_CAPSTONE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier,
  );

  return {
    stage: 'telegraph',
    phase,
    elapsedSteps: 0,
    telegraphSteps: ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
    activeSteps: spec.activeSteps,
    recoverySteps: spec.recoverySteps,
    originX: input.originX,
    originY: input.originY,
    baseAngleRad: normalizeAngleRad(input.baseAngleRad ?? 0),
    sweepRateRadPerStep: input.sweepRateRadPerStep ?? 1.5 * DEG,
    rangeMeters: spec.rangeMeters,
    beamWidthMeters: spec.widthMeters,
    beamDamage,
    beams: [],
  };
}

/**
 * Advances the Capstone Boss overexposure sweep attack by one fixed simulation step.
 * After the 90-step telegraph completes, four rotating bleached beams fire across the arena.
 */
export function stepAct4OverexposureSweepState(
  state: Act4OverexposureSweepState,
  targets: readonly Act4BeamTarget[] = [],
): Act4OverexposureSweepStepResult {
  if (state.stage === 'complete') {
    return { state, firedThisStep: false, hits: [] };
  }

  const nextElapsed = state.elapsedSteps + 1;

  if (state.stage === 'telegraph') {
    if (nextElapsed < state.telegraphSteps) {
      return {
        state: { ...state, elapsedSteps: nextElapsed },
        firedThisStep: false,
        hits: [],
      };
    }

    const beams = buildQuadOverexposureBeams(
      state.originX,
      state.originY,
      state.baseAngleRad,
      state.rangeMeters,
      state.beamWidthMeters,
      state.beamDamage,
    );
    const hits = evaluateOverexposureBeamHits(beams, targets);
    return {
      state: {
        ...state,
        stage: 'firing',
        elapsedSteps: nextElapsed,
        beams,
      },
      firedThisStep: true,
      hits,
    };
  }

  if (state.stage === 'firing') {
    const firingEnd = state.telegraphSteps + state.activeSteps;
    if (nextElapsed < firingEnd) {
      const nextAngle = normalizeAngleRad(state.baseAngleRad + state.sweepRateRadPerStep);
      const beams = buildQuadOverexposureBeams(
        state.originX,
        state.originY,
        nextAngle,
        state.rangeMeters,
        state.beamWidthMeters,
        state.beamDamage,
      );
      const hits = evaluateOverexposureBeamHits(beams, targets);
      return {
        state: {
          ...state,
          elapsedSteps: nextElapsed,
          baseAngleRad: nextAngle,
          beams,
        },
        firedThisStep: false,
        hits,
      };
    }
    return {
      state: { ...state, stage: 'recovery', elapsedSteps: nextElapsed, beams: [] },
      firedThisStep: false,
      hits: [],
    };
  }

  const recoveryEnd = state.telegraphSteps + state.activeSteps + state.recoverySteps;
  const nextStage: Act4OverexposureSweepStage = nextElapsed >= recoveryEnd ? 'complete' : 'recovery';
  return {
    state: { ...state, stage: nextStage, elapsedSteps: nextElapsed, beams: [] },
    firedThisStep: false,
    hits: [],
  };
}

function evaluateOverexposureBeamHits(
  beams: readonly Act4OverexposureRay[],
  targets: readonly Act4BeamTarget[],
): readonly Act4BeamHitRecord[] {
  const hits: Act4BeamHitRecord[] = [];
  for (const target of targets) {
    const beamIndices: number[] = [];
    for (const beam of beams) {
      const dist = pointToSegmentDistance(target.x, target.y, beam.startX, beam.startY, beam.endX, beam.endY);
      if (dist <= beam.widthMeters * 0.5 + target.radius) {
        beamIndices.push(beam.index);
      }
    }
    if (beamIndices.length > 0) {
      const firstBeam = beams[beamIndices[0] ?? 0];
      hits.push({
        targetId: target.id,
        damage: firstBeam ? firstBeam.damage : 0,
        beamIndices,
      });
    }
  }
  return hits;
}
