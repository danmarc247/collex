/** Act IV bosses: phases by health and attack plans scaled to the phase. */

import {
  ACT4_BOSS_PHASE_THRESHOLDS,
  ACT4_BOSS_STAT_BOUNDS,
  ACT4_CAPSTONE_ATTACK_SPECS,
  ACT4_CAPSTONE_BOSS_SPEC,
  ACT4_ZONE_BOSS_SPECS,
  ACT4_ZONE_BOSS_THRESHOLDS,
  type Act4BossAttackSpec,
  type Act4BossPatternId,
  type Act4BossPhase,
  type Act4CapstoneArenaHazard,
  type Act4ZoneBossStage,
} from './bosses.data';
import type { Act4EnemyKind, Act4ZoneBossId } from './ids';

/** Resolves the Zone Boss stage (0..3) corresponding to 75%, 50%, 25% HP thresholds. */
export function resolveAct4ZoneBossStage(hp: number, maxHp: number): Act4ZoneBossStage {
  if (maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > 0.75) return 0;
  if (ratio > 0.5) return 1;
  if (ratio > 0.25) return 2;
  return 3;
}

export interface Act4ZoneBossTransition {
  readonly bossId: Act4ZoneBossId;
  readonly previousStage: Act4ZoneBossStage;
  readonly nextStage: Act4ZoneBossStage;
  readonly transitioned: boolean;
  readonly crossedThresholds: readonly (0.75 | 0.5 | 0.25)[];
  readonly invulnerable: boolean;
  readonly invulnerabilitySteps: number;
  readonly clearsExistingHazards: boolean;
  readonly hazardKind: Act4CapstoneArenaHazard;
  readonly summonKind: Act4EnemyKind;
  readonly summonCount: number;
}

/**
 * Evaluates a Bleached Space Zone Boss crossing 75%, 50%, or 25% HP thresholds,
 * clearing transient hazards, entering invulnerability, and spawning reinforcements.
 */
export function evaluateAct4ZoneBossTransition(
  bossId: Act4ZoneBossId,
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act4ZoneBossTransition {
  const spec = ACT4_ZONE_BOSS_SPECS[bossId];
  const previousStage = resolveAct4ZoneBossStage(prevHp, maxHp);
  const nextStage = resolveAct4ZoneBossStage(nextHp, maxHp);
  const crossedThresholds: (0.75 | 0.5 | 0.25)[] = [];

  if (nextStage > previousStage) {
    for (let idx = previousStage; idx < nextStage; idx++) {
      const t = (ACT4_ZONE_BOSS_THRESHOLDS as readonly (0.75 | 0.5 | 0.25)[])[idx];
      if (t !== undefined) crossedThresholds.push(t);
    }
  }

  const transitioned = crossedThresholds.length > 0;
  return {
    bossId,
    previousStage,
    nextStage,
    transitioned,
    crossedThresholds,
    invulnerable: transitioned,
    invulnerabilitySteps: transitioned ? spec.transitionInvulnerabilitySteps : 0,
    clearsExistingHazards: transitioned,
    hazardKind: spec.hazardKind,
    summonKind: spec.summonKind,
    summonCount: transitioned ? spec.summonCount * crossedThresholds.length : 0,
  };
}

/** Resolves the Act IV Capstone Boss phase (1, 2, or 3) from current and maximum HP. */
export function resolveAct4BossPhase(hp: number, maxHp: number): Act4BossPhase {
  if (maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > ACT4_BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 1;
  if (ratio > ACT4_BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 2;
  return 3;
}

export interface Act4BossPhaseTransition {
  readonly previousPhase: Act4BossPhase;
  readonly nextPhase: Act4BossPhase;
  readonly transitioned: boolean;
  readonly invulnerabilitySteps: number;
  readonly clearsExistingHazards: boolean;
  readonly addSpawnCount: number;
  readonly addKind: Act4EnemyKind | null;
  readonly arenaHazard: Act4CapstoneArenaHazard;
}

/** Computes deterministic phase transition metadata when damage crosses Capstone Boss HP thresholds. */
export function evaluateAct4BossPhaseTransition(
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act4BossPhaseTransition {
  const previousPhase = resolveAct4BossPhase(prevHp, maxHp);
  const nextPhase = resolveAct4BossPhase(nextHp, maxHp);
  const transitioned = nextPhase > previousPhase;
  const targetSpec = ACT4_CAPSTONE_BOSS_SPEC.phases[nextPhase];

  return {
    previousPhase,
    nextPhase,
    transitioned,
    invulnerabilitySteps: transitioned ? targetSpec.invulnerabilityStepsOnEntry : 0,
    clearsExistingHazards: transitioned && targetSpec.clearsHazardsOnEntry,
    addSpawnCount: transitioned ? targetSpec.addSpawnCount : 0,
    addKind: transitioned ? targetSpec.addKind : null,
    arenaHazard: targetSpec.arenaHazard,
  };
}

export interface ScaledAct4BossAttackPlan {
  readonly phase: Act4BossPhase;
  readonly patternId: Act4BossPatternId;
  readonly spec: Act4BossAttackSpec;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly damage: number;
}

/** Resolves the deterministic attack pattern and phase-scaled timings for a Capstone sequence index. */
export function resolveAct4CapstoneAttack(
  phase: Act4BossPhase,
  sequenceIndex: number,
): ScaledAct4BossAttackPlan {
  const phaseSpec = ACT4_CAPSTONE_BOSS_SPEC.phases[phase];
  const idx = Math.abs(Math.floor(sequenceIndex)) % phaseSpec.attackSequence.length;
  const patternId = phaseSpec.attackSequence[idx] ?? 'high_voltage_ink_arc';
  const spec = ACT4_CAPSTONE_ATTACK_SPECS[patternId];
  const cadence = phaseSpec.cadenceMultiplier;
  const windupSteps =
    spec.shape === 'beam_sweep' || spec.shape === 'cataclysm'
      ? spec.windupSteps
      : Math.max(ACT4_BOSS_STAT_BOUNDS.minWindupSteps, Math.round(spec.windupSteps * cadence));

  return {
    phase,
    patternId,
    spec,
    windupSteps,
    activeSteps: spec.activeSteps,
    recoverySteps: Math.max(ACT4_BOSS_STAT_BOUNDS.minRecoverySteps, Math.round(spec.recoverySteps * cadence)),
    cooldownSteps: Math.max(ACT4_BOSS_STAT_BOUNDS.minCooldownSteps, Math.round(spec.cooldownSteps * cadence)),
    damage: Math.round(ACT4_CAPSTONE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
  };
}
