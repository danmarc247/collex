/** Capstone attack: three converging beams that are announced and then hit. */

import { pointToSegmentDistance } from '../../math/segments';
import { ACT3_CAPSTONE_ATTACK_SPECS, ACT3_CAPSTONE_BOSS_SPEC, type Act3BossPhase } from './bosses.data';
import { ACT3_BEAM_SPLIT_TELEGRAPH_STEPS } from './constants';

export type Act3BeamSplitStage = 'telegraph' | 'firing' | 'recovery' | 'complete';

export interface Act3ConvergingBeamRay {
  readonly index: 0 | 1 | 2;
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly widthMeters: number;
  readonly damage: number;
}

export interface Act3BeamSplitState {
  readonly stage: Act3BeamSplitStage;
  readonly phase: Act3BossPhase;
  readonly elapsedSteps: number;
  readonly telegraphSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly originX: number;
  readonly originY: number;
  readonly focusX: number;
  readonly focusY: number;
  readonly rangeMeters: number;
  readonly beamWidthMeters: number;
  readonly beamDamage: number;
  readonly emitterSpanMeters: number;
  readonly beams: readonly Act3ConvergingBeamRay[];
}

export interface Act3BeamTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface Act3BeamHitRecord {
  readonly targetId: string;
  readonly damage: number;
  readonly beamIndices: readonly number[];
}

export interface Act3BeamSplitStepResult {
  readonly state: Act3BeamSplitState;
  readonly firedThisStep: boolean;
  readonly hits: readonly Act3BeamHitRecord[];
}

function buildConvergingBeams(
  originX: number,
  originY: number,
  focusX: number,
  focusY: number,
  rangeMeters: number,
  widthMeters: number,
  damage: number,
  emitterSpanMeters: number,
): readonly Act3ConvergingBeamRay[] {
  const dx = focusX - originX;
  const dy = focusY - originY;
  const len = Math.hypot(dx, dy);
  const axisX = len > 1e-6 ? dx / len : 1;
  const axisY = len > 1e-6 ? dy / len : 0;
  const perpX = -axisY;
  const perpY = axisX;

  const targetFocusX = len > 1e-6 ? focusX : originX + rangeMeters * 0.5;
  const targetFocusY = len > 1e-6 ? focusY : originY;

  const offsets: readonly [-1, 0, 1] = [-1, 0, 1];
  return offsets.map((slot, index) => {
    const startX = originX + perpX * slot * emitterSpanMeters;
    const startY = originY + perpY * slot * emitterSpanMeters;
    const beamDx = targetFocusX - startX;
    const beamDy = targetFocusY - startY;
    const beamLen = Math.hypot(beamDx, beamDy);
    const dirX = beamLen > 1e-6 ? beamDx / beamLen : axisX;
    const dirY = beamLen > 1e-6 ? beamDy / beamLen : axisY;
    return {
      index: index as 0 | 1 | 2,
      startX: Number(startX.toFixed(4)),
      startY: Number(startY.toFixed(4)),
      endX: Number((startX + dirX * rangeMeters).toFixed(4)),
      endY: Number((startY + dirY * rangeMeters).toFixed(4)),
      widthMeters,
      damage,
    };
  });
}

/** Creates the initial 1.5s (90-step) multi-stage beam-split telegraph state. */
export function createAct3BeamSplitState(input: {
  readonly phase?: Act3BossPhase;
  readonly originX: number;
  readonly originY: number;
  readonly focusX: number;
  readonly focusY: number;
  readonly emitterSpanMeters?: number;
}): Act3BeamSplitState {
  const phase = input.phase ?? 1;
  const spec = ACT3_CAPSTONE_ATTACK_SPECS.chrome_beam_split;
  const phaseSpec = ACT3_CAPSTONE_BOSS_SPEC.phases[phase];
  const beamDamage = Math.round(
    ACT3_CAPSTONE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier,
  );

  return {
    stage: 'telegraph',
    phase,
    elapsedSteps: 0,
    telegraphSteps: ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
    activeSteps: spec.activeSteps,
    recoverySteps: spec.recoverySteps,
    originX: input.originX,
    originY: input.originY,
    focusX: input.focusX,
    focusY: input.focusY,
    rangeMeters: spec.rangeMeters,
    beamWidthMeters: spec.widthMeters,
    beamDamage,
    emitterSpanMeters: input.emitterSpanMeters ?? 3.0,
    beams: [],
  };
}

/**
 * Advances the Capstone Boss beam-split attack by one fixed simulation step.
 * After the 1.5s (90-step) telegraph completes, the laser splits into 3 converging
 * beams across the arena floor and damages targets intersected by any beam path.
 */
export function stepAct3BeamSplitState(
  state: Act3BeamSplitState,
  targets: readonly Act3BeamTarget[] = [],
): Act3BeamSplitStepResult {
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

    const beams = buildConvergingBeams(
      state.originX,
      state.originY,
      state.focusX,
      state.focusY,
      state.rangeMeters,
      state.beamWidthMeters,
      state.beamDamage,
      state.emitterSpanMeters,
    );

    const hits = evaluateConvergingBeamHits(beams, targets);
    const nextState: Act3BeamSplitState = {
      ...state,
      stage: 'firing',
      elapsedSteps: nextElapsed,
      beams,
    };
    return { state: nextState, firedThisStep: true, hits };
  }

  if (state.stage === 'firing') {
    const firingEnd = state.telegraphSteps + state.activeSteps;
    if (nextElapsed < firingEnd) {
      const hits = evaluateConvergingBeamHits(state.beams, targets);
      return {
        state: { ...state, elapsedSteps: nextElapsed },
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
  const nextStage: Act3BeamSplitStage = nextElapsed >= recoveryEnd ? 'complete' : 'recovery';
  return {
    state: { ...state, stage: nextStage, elapsedSteps: nextElapsed, beams: [] },
    firedThisStep: false,
    hits: [],
  };
}

function evaluateConvergingBeamHits(
  beams: readonly Act3ConvergingBeamRay[],
  targets: readonly Act3BeamTarget[],
): readonly Act3BeamHitRecord[] {
  const hits: Act3BeamHitRecord[] = [];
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
