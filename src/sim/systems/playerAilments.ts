/**
 * Which elements the player's weapons and skills build up on what they hit. One table for enemies and
 * for the targets of the training range, so the range shows what happens in play.
 */

import type { SkillId } from '../core';
import type { WeaponStats } from '../tuning';
import type { EnemyAilmentId } from './ailmentCombos';
import type { ProvingAilment } from './provingBay';

export type AilmentBuildup = Partial<Record<EnemyAilmentId, number>>;

/** Shock per point of static a weapon collects with a hit. */
const SHOCK_PER_STATIC = 2;

/** The burst when the static of a weapon discharges. */
export const STATIC_DISCHARGE_AILMENTS: AilmentBuildup = { shock: 40 };

export function weaponAilments(weapon: Pick<WeaponStats, 'staticPerHit'>): AilmentBuildup | undefined {
  return weapon.staticPerHit > 0 ? { shock: weapon.staticPerHit * SHOCK_PER_STATIC } : undefined;
}

const SKILL_AILMENTS: Partial<Record<SkillId, AilmentBuildup>> = {
  arc_discharge: { shock: 45 },
  thread_run: { shock: 50 },
  prism_guard: { shock: 35 },
  zero_hour: { cryo: 100 },
  pale_divide: { burn: 52 },
  event_horizon: { shock: 28 },
  phase_stitch: { cryo: 55 },
  blood_orbit: { burn: 100 },
  rail_overwatch: { shock: 45 },
  telemetry_ping: { shock: 45 },
  sodium_flare: { burn: 55 },
  cryo_vent: { cryo: 35 },
  pneumatic_breach: { poison: 30 },
  rebar_sweep: { poison: 30 },
  rail_lock: { shock: 45 },
  // Per pulse, on the first two of a zone (`ailmentPulses`): as much in total as eight pulses of 14.
  slurry_trench: { poison: 56 },
};

export function skillAilments(skillId: SkillId): AilmentBuildup | undefined {
  return SKILL_AILMENTS[skillId];
}

/** The training range names the poison element "corrosive". */
export function provingAilments(
  buildup: AilmentBuildup | undefined,
): Partial<Record<ProvingAilment, number>> | undefined {
  if (!buildup) return undefined;
  const { poison, ...rest } = buildup;
  return poison === undefined ? rest : { ...rest, corrosive: poison };
}
