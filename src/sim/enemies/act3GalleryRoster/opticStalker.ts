/** Optic stalker: strike out of its cloak that leaves the target vulnerable. */

import { ACT3_ENEMY_ROSTER } from './enemies.data';

export interface Act3OpticAmbushResult {
  readonly ambushed: boolean;
  readonly nextCloaked: boolean;
  readonly burstDamage: number;
  readonly vulnerabilityApplied: boolean;
  readonly vulnerabilityPct: number;
  readonly vulnerabilityDurationSteps: number;
}

/**
 * Evaluates an Optic Stalker ambush strike from stealth within melee range,
 * dropping stealth, applying vulnerability, and dealing burst damage.
 */
export function resolveAct3OpticStalkerAmbush(input: {
  readonly cloaked: boolean;
  readonly distanceToTarget: number;
  readonly baseDamage: number;
}): Act3OpticAmbushResult {
  const mech = ACT3_ENEMY_ROSTER.optic_stalker.mechanic;
  const ambushRange =
    mech.kind === 'optic_stealth' ? mech.ambushRangeMeters : ACT3_ENEMY_ROSTER.optic_stalker.attackRange;
  const ambushMult = mech.kind === 'optic_stealth' ? mech.ambushDamageMult : 1.85;
  const vulnPct = mech.kind === 'optic_stealth' ? mech.vulnerabilityDebuffPct : 0.25;
  const vulnSteps = mech.kind === 'optic_stealth' ? mech.vulnerabilityDurationSteps : 180;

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
