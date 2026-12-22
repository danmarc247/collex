/** Finale boss: phases by health and attack plans scaled to the phase. */

import {
  ACT5_BOSS_STAT_BOUNDS,
  ACT5_FINALE_ATTACK_SPECS,
  ACT5_FINALE_BOSS_SPEC,
  ACT5_FINALE_PHASE_THRESHOLDS,
  type Act5FinaleArenaHazard,
  type Act5FinaleAttackSpec,
  type Act5FinaleBossPatternId,
  type Act5FinaleBossPhase,
} from './bosses.data';
import type { Act5EnemyKind } from './ids';

/** Resolves the Wet Room Finale Capstone Boss phase (0, 1, 2, or 3) from current and max HP. */
export function resolveAct5FinaleBossPhase(hp: number, maxHp: number): Act5FinaleBossPhase {
  if (maxHp <= 0 || hp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > ACT5_FINALE_PHASE_THRESHOLDS.phase1BreachRatio) return 0;
  if (ratio > ACT5_FINALE_PHASE_THRESHOLDS.phase2FoldRatio) return 1;
  return 2;
}

export interface Act5FinalePhaseTransition {
  readonly previousPhase: Act5FinaleBossPhase;
  readonly nextPhase: Act5FinaleBossPhase;
  readonly transitioned: boolean;
  readonly invulnerabilitySteps: number;
  readonly resonanceShockwavesActive: boolean;
  readonly dimensionalFoldActive: boolean;
  readonly sweepingLasersActive: boolean;
  readonly singularityExposed: boolean;
  readonly singularityCountdownSteps: number;
  readonly addSpawnCount: number;
  readonly addKind: Act5EnemyKind | null;
  readonly arenaHazard: Act5FinaleArenaHazard;
}

/** Computes deterministic phase transition metadata when damage changes Finale Boss HP. */
export function evaluateAct5FinalePhaseTransition(
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act5FinalePhaseTransition {
  const previousPhase = resolveAct5FinaleBossPhase(prevHp, maxHp);
  const nextPhase = resolveAct5FinaleBossPhase(nextHp, maxHp);
  const transitioned = nextPhase > previousPhase;
  const targetSpec = ACT5_FINALE_BOSS_SPEC.phases[nextPhase];

  return {
    previousPhase,
    nextPhase,
    transitioned,
    invulnerabilitySteps: transitioned ? targetSpec.invulnerabilityStepsOnEntry : 0,
    resonanceShockwavesActive: nextPhase >= 1,
    dimensionalFoldActive: nextPhase >= 2,
    sweepingLasersActive: nextPhase >= 2,
    singularityExposed: nextPhase === 3,
    singularityCountdownSteps: nextPhase === 3 ? targetSpec.singularityCountdownSteps : 0,
    addSpawnCount: transitioned ? targetSpec.addSpawnCount : 0,
    addKind: transitioned ? targetSpec.addKind : null,
    arenaHazard: targetSpec.arenaHazard,
  };
}

export interface ScaledAct5FinaleAttackPlan {
  readonly phase: Act5FinaleBossPhase;
  readonly patternId: Act5FinaleBossPatternId;
  readonly spec: Act5FinaleAttackSpec;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly damage: number;
}

/** Resolves the deterministic Finale Boss attack pattern and phase-scaled timings. */
export function resolveAct5FinaleAttack(
  phase: Act5FinaleBossPhase,
  sequenceIndex: number,
): ScaledAct5FinaleAttackPlan {
  const phaseSpec = ACT5_FINALE_BOSS_SPEC.phases[phase];
  const idx = Math.abs(Math.floor(sequenceIndex)) % phaseSpec.attackSequence.length;
  const patternId = phaseSpec.attackSequence[idx] ?? 'resonance_shockwave_ring';
  const spec = ACT5_FINALE_ATTACK_SPECS[patternId];
  const cadence = phaseSpec.cadenceMultiplier;

  return {
    phase,
    patternId,
    spec,
    windupSteps: Math.max(ACT5_BOSS_STAT_BOUNDS.minWindupSteps, Math.round(spec.windupSteps * cadence)),
    activeSteps: spec.activeSteps,
    recoverySteps: Math.max(ACT5_BOSS_STAT_BOUNDS.minRecoverySteps, Math.round(spec.recoverySteps * cadence)),
    cooldownSteps: Math.max(ACT5_BOSS_STAT_BOUNDS.minCooldownSteps, Math.round(spec.cooldownSteps * cadence)),
    damage: Math.round(ACT5_FINALE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
  };
}
