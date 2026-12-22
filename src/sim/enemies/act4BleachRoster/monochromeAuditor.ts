/** Monochrome auditor: aura that drains the player and refills its own barrier. */

import { ACT4_ENEMY_ROSTER } from './enemies.data';

export interface Act4MonochromeAuditStepResult {
  readonly inDrainField: boolean;
  readonly distance: number;
  readonly drainedAmount: number;
  readonly nextPlayerResource: number;
  readonly barrierRegenerated: number;
  readonly nextAuditorBarrier: number;
}

/**
 * Evaluates one fixed simulation step of a Monochrome Auditor's drain aura,
 * consuming the player's resource meter while regenerating the auditor's defensive barrier.
 */
export function evaluateAct4MonochromeAuditStep(input: {
  readonly auditorX: number;
  readonly auditorY: number;
  readonly auditorBarrier: number;
  readonly auditorBarrierMax?: number;
  readonly drainAuraRadiusMeters?: number;
  readonly drainPerStep?: number;
  readonly barrierRegenPerStep?: number;
  readonly barrierRegenPerDrainedUnit?: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly playerResource: number;
}): Act4MonochromeAuditStepResult {
  const mech = ACT4_ENEMY_ROSTER.monochrome_auditor.mechanic;
  const radius =
    input.drainAuraRadiusMeters ?? (mech.kind === 'monochrome_audit' ? mech.drainAuraRadiusMeters : 6.0);
  const drainPerStep = input.drainPerStep ?? (mech.kind === 'monochrome_audit' ? mech.drainPerStep : 0.6);
  const barrierMax = input.auditorBarrierMax ?? (mech.kind === 'monochrome_audit' ? mech.barrierMax : 280);
  const baseRegen =
    input.barrierRegenPerStep ?? (mech.kind === 'monochrome_audit' ? mech.barrierRegenPerStep : 0.85);
  const drainRegenRatio =
    input.barrierRegenPerDrainedUnit ??
    (mech.kind === 'monochrome_audit' ? mech.barrierRegenPerDrainedUnit : 0.5);

  const distance = Math.hypot(input.playerX - input.auditorX, input.playerY - input.auditorY);
  const currentBarrier = Math.max(0, Math.min(barrierMax, input.auditorBarrier));
  const currentResource = Math.max(0, input.playerResource);

  if (distance > radius + 1e-9) {
    return {
      inDrainField: false,
      distance: Number(distance.toFixed(4)),
      drainedAmount: 0,
      nextPlayerResource: currentResource,
      barrierRegenerated: 0,
      nextAuditorBarrier: currentBarrier,
    };
  }

  const drainedAmount = Number(Math.min(currentResource, drainPerStep).toFixed(4));
  const nextPlayerResource = Number(Math.max(0, currentResource - drainedAmount).toFixed(4));
  const rawGain = baseRegen + drainedAmount * drainRegenRatio;
  const nextAuditorBarrier = Number(Math.min(barrierMax, currentBarrier + rawGain).toFixed(4));
  const barrierRegenerated = Number((nextAuditorBarrier - currentBarrier).toFixed(4));

  return {
    inDrainField: true,
    distance: Number(distance.toFixed(4)),
    drainedAmount,
    nextPlayerResource,
    barrierRegenerated,
    nextAuditorBarrier,
  };
}
