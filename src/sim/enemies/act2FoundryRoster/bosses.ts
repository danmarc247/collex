/** Act II bosses: lookup by name, phases by health and attack plans scaled to the phase. */

import {
  ACT2_BOSS_ID_ALIASES,
  ACT2_BOSS_PHASE_THRESHOLDS,
  ACT2_BOSS_STAT_BOUNDS,
  ACT2_CAPSTONE_ATTACK_SPECS,
  ACT2_CAPSTONE_BOSS_SPEC,
  type Act2BossAttackSpec,
  type Act2BossPatternId,
  type Act2BossPhase,
  type Act2CapstoneArenaHazard,
} from './bosses.data';
import type { Act2CapstoneBossId, Act2EnemyKind, Act2ZoneBossId } from './ids';

/** Resolves any Act II zone or capstone boss ID, canonical alias, or zone ID to its Act II spec ID. */
export function resolveAct2BossId(key: string): Act2ZoneBossId | Act2CapstoneBossId | undefined {
  return ACT2_BOSS_ID_ALIASES[key.trim().toLowerCase()];
}

/** Resolves the Act II Capstone Boss phase (1, 2, or 3) from current and maximum HP. */
export function resolveAct2BossPhase(hp: number, maxHp: number): Act2BossPhase {
  if (maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > ACT2_BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 1;
  if (ratio > ACT2_BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 2;
  return 3;
}

export interface Act2BossPhaseTransition {
  readonly previousPhase: Act2BossPhase;
  readonly nextPhase: Act2BossPhase;
  readonly transitioned: boolean;
  readonly invulnerabilitySteps: number;
  readonly addSpawnCount: number;
  readonly addKind: Act2EnemyKind | null;
  readonly arenaHazard: Act2CapstoneArenaHazard;
}

/** Computes deterministic phase transition metadata when damage changes Capstone Boss HP. */
export function evaluateAct2BossPhaseTransition(
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act2BossPhaseTransition {
  const previousPhase = resolveAct2BossPhase(prevHp, maxHp);
  const nextPhase = resolveAct2BossPhase(nextHp, maxHp);
  const transitioned = nextPhase > previousPhase;
  const targetSpec = ACT2_CAPSTONE_BOSS_SPEC.phases[nextPhase];

  return {
    previousPhase,
    nextPhase,
    transitioned,
    invulnerabilitySteps: transitioned ? targetSpec.invulnerabilityStepsOnEntry : 0,
    addSpawnCount: transitioned ? targetSpec.addSpawnCount : 0,
    addKind: transitioned ? targetSpec.addKind : null,
    arenaHazard: targetSpec.arenaHazard,
  };
}

export interface ScaledAct2BossAttackPlan {
  readonly phase: Act2BossPhase;
  readonly patternId: Act2BossPatternId;
  readonly spec: Act2BossAttackSpec;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly damage: number;
}

/** Resolves the deterministic attack pattern and phase-scaled timings for a sequence index. */
export function resolveAct2CapstoneAttack(
  phase: Act2BossPhase,
  sequenceIndex: number,
): ScaledAct2BossAttackPlan {
  const phaseSpec = ACT2_CAPSTONE_BOSS_SPEC.phases[phase];
  const idx = Math.abs(Math.floor(sequenceIndex)) % phaseSpec.attackSequence.length;
  const patternId = phaseSpec.attackSequence[idx] ?? 'slag_cleave';
  const spec = ACT2_CAPSTONE_ATTACK_SPECS[patternId];

  const cadence = phaseSpec.cadenceMultiplier;
  return {
    phase,
    patternId,
    spec,
    windupSteps: Math.max(ACT2_BOSS_STAT_BOUNDS.minWindupSteps, Math.round(spec.windupSteps * cadence)),
    activeSteps: spec.activeSteps,
    recoverySteps: Math.max(ACT2_BOSS_STAT_BOUNDS.minRecoverySteps, Math.round(spec.recoverySteps * cadence)),
    cooldownSteps: Math.max(ACT2_BOSS_STAT_BOUNDS.minCooldownSteps, Math.round(spec.cooldownSteps * cadence)),
    damage: Math.round(ACT2_CAPSTONE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
  };
}
