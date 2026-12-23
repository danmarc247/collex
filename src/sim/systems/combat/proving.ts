import { getActiveChassisProfileModifiers } from '../chassisProfiles';
import type { SimInternal } from '../internal';
import { leechLife, siphonLife } from '../playerRecovery';
import {
  damageProvingTarget,
  type ProvingAilment,
  type ProvingHitResult,
  type ProvingTarget,
} from '../provingBay';
import { numericMechanic } from './chassis';
import { condDamagePct, critChance, critMult } from './hitModifiers';

export interface ProvingHitOpts {
  /** Roll a crit with the player's stats. */
  crit?: boolean;
  /** Crit decided by the caller (delayed hits). */
  forceCrit?: boolean;
  /** Optional ailment buildup values to apply on hit. */
  ailments?: Partial<Record<ProvingAilment, number>>;
  /** Stagger buildup applied to the proving target. */
  stagger?: number;
  /** Heal the player by leechPct of the damage dealt. */
  leech?: boolean;
  /** Delayed Chromatic Shearing hit: skips crit siphon. */
  delayed?: boolean;
}

/**
 * Applies a player weapon or skill hit to a Proving Bay target using the player's
 * stats, conditional affixes (elite / staggered), crit rolls, leech, and survival passives.
 */
export function hitProvingTarget(
  sim: SimInternal,
  target: ProvingTarget,
  raw: number,
  o: ProvingHitOpts = {},
): ProvingHitResult | null {
  const bay = sim.provingBay;
  if (!bay) return null;

  const targetProfile = {
    elite: target.elite,
    state: target.ailmentActiveSteps.stagger > 0 ? 'stagger' : 'idle',
  };

  let amount = raw;
  if (o.crit || o.delayed) {
    const extra = condDamagePct(sim, targetProfile);
    const sheetMult = 1 + (sim.p.stats.damagePct ?? 0) / 100;
    if (extra !== 0 && sheetMult > 0) amount *= (sheetMult + extra / 100) / sheetMult;
  }

  let crit = o.forceCrit ?? false;
  if (o.crit) {
    crit = sim.rng.combat.chance(critChance(sim, targetProfile));
  }
  const mult = crit ? critMult(sim, targetProfile) : 1;

  const chassisMods = getActiveChassisProfileModifiers(sim);
  const overloadAilmentPct = numericMechanic(chassisMods.mechanics, 'overloadAilmentPotencyPct');
  const ailmentMult = 1 + overloadAilmentPct / 100;
  const ailments: Partial<Record<ProvingAilment, number>> = o.ailments ? { ...o.ailments } : {};
  if (ailmentMult > 1) {
    for (const key of Object.keys(ailments) as ProvingAilment[]) {
      const val = ailments[key];
      if (val !== undefined && val > 0) {
        ailments[key] = val * ailmentMult;
      }
    }
  }
  if (o.stagger && o.stagger > 0) {
    const staggerAmt = o.stagger * (1 + ((sim.p.stats.staggerPct ?? 0) + overloadAilmentPct) / 100);
    ailments.stagger = (ailments.stagger ?? 0) + staggerAmt;
  }

  const res = damageProvingTarget(
    bay,
    target.id,
    {
      amount: Math.max(0, amount),
      crit,
      critMult: mult,
      ailments,
    },
    sim.events,
  );

  const dealt = res.effectiveDamage;
  if (o.leech) leechLife(sim, dealt);
  if (crit && !o.forceCrit && !o.delayed) siphonLife(sim, 'crit');
  return res;
}
