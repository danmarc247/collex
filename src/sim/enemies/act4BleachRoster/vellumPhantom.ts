/** Vellum phantom: strike out of its cloak that leaves the target vulnerable. */

import { ACT4_ENEMY_ROSTER } from './enemies.data';

export interface Act4VellumAmbushResult {
  readonly ambushed: boolean;
  readonly nextCloaked: boolean;
  readonly burstDamage: number;
  readonly vulnerabilityApplied: boolean;
  readonly vulnerabilityPct: number;
  readonly vulnerabilityDurationSteps: number;
}

/**
 * Evaluates a Vellum Phantom dash-strike ambush from stealth within melee range,
 * dropping cloak, dealing burst damage, and applying vulnerability debuff.
 */
export function resolveAct4VellumPhantomAmbush(input: {
  readonly cloaked: boolean;
  readonly distanceToTarget: number;
  readonly baseDamage: number;
  readonly ambushRangeMeters?: number;
}): Act4VellumAmbushResult {
  const def = ACT4_ENEMY_ROSTER.vellum_phantom;
  const mech = def.mechanic;
  const ambushRange =
    input.ambushRangeMeters ?? (mech.kind === 'vellum_ambush' ? mech.ambushRangeMeters : def.attackRange);
  const ambushMult = mech.kind === 'vellum_ambush' ? mech.ambushDamageMult : 1.95;
  const vulnPct = mech.kind === 'vellum_ambush' ? mech.vulnerabilityDebuffPct : 0.3;
  const vulnSteps = mech.kind === 'vellum_ambush' ? mech.vulnerabilityDurationSteps : 180;

  if (!input.cloaked || input.distanceToTarget > ambushRange) {
    return {
      ambushed: false,
      nextCloaked: input.cloaked,
      burstDamage: Math.max(0, Math.round(input.baseDamage)),
      vulnerabilityApplied: false,
      vulnerabilityPct: 0,
      vulnerabilityDurationSteps: 0,
    };
  }

  return {
    ambushed: true,
    nextCloaked: false,
    burstDamage: Math.max(1, Math.round(input.baseDamage * ambushMult)),
    vulnerabilityApplied: true,
    vulnerabilityPct: vulnPct,
    vulnerabilityDurationSteps: vulnSteps,
  };
}
