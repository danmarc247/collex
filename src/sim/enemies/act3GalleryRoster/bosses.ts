/** Sector III bosses: phases by health and attack plans scaled to the phase. */

import {
  ACT3_BOSS_PHASE_THRESHOLDS,
  ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS,
  ACT3_ZONE_BOSS_SPECS,
  type Act3BossPhase,
  type Act3ZoneBossRefractionStage,
} from './bosses.data';
import type { Act3ZoneBossId } from './constants';

/** Resolves the Zone Boss refraction stage (0..3) corresponding to 75%, 50%, 25% thresholds. */
export function resolveAct3ZoneBossRefractionStage(hp: number, maxHp: number): Act3ZoneBossRefractionStage {
  if (maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > 0.75) return 0;
  if (ratio > 0.5) return 1;
  if (ratio > 0.25) return 2;
  return 3;
}

export interface Act3ZoneBossRefractionTransition {
  readonly bossId: Act3ZoneBossId;
  readonly previousStage: Act3ZoneBossRefractionStage;
  readonly nextStage: Act3ZoneBossRefractionStage;
  readonly transitioned: boolean;
  readonly crossedThresholds: readonly (0.75 | 0.5 | 0.25)[];
  readonly invulnerable: boolean;
  readonly invulnerabilitySteps: number;
  readonly summonKind: 'refractive_sentinel';
  readonly summonCount: number;
}

/**
 * Evaluates a Gallery/Optic Zone Boss crossing 75%, 50%, or 25% HP thresholds,
 * entering an invulnerable refraction phase and summoning Refractive Sentinel minions.
 */
export function evaluateAct3ZoneBossRefractionTransition(
  bossId: Act3ZoneBossId,
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Act3ZoneBossRefractionTransition {
  const spec = ACT3_ZONE_BOSS_SPECS[bossId];
  const previousStage = resolveAct3ZoneBossRefractionStage(prevHp, maxHp);
  const nextStage = resolveAct3ZoneBossRefractionStage(nextHp, maxHp);
  const crossedThresholds: (0.75 | 0.5 | 0.25)[] = [];

  if (nextStage > previousStage) {
    for (let idx = previousStage; idx < nextStage; idx++) {
      const t = (ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS as readonly (0.75 | 0.5 | 0.25)[])[idx];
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
    invulnerabilitySteps: transitioned ? spec.refractionInvulnerabilitySteps : 0,
    summonKind: spec.sentinelSummonKind,
    summonCount: transitioned ? spec.sentinelSummonCount * crossedThresholds.length : 0,
  };
}

/** Resolves the Sector III Capstone Boss phase (1, 2, or 3) from current and maximum HP. */
export function resolveAct3BossPhase(hp: number, maxHp: number): Act3BossPhase {
  if (maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > ACT3_BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 1;
  if (ratio > ACT3_BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 2;
  return 3;
}
