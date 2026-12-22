/** Crit chance, cooldown and resistances under the Paradox caps, and crits above 100 %. */

import type { Rng } from '../../rng';
import { PLAYER } from '../../tuning';
import type { InventoryState, Stats } from '../types';
import {
  NORMAL_COOLDOWN_CAP_PCT,
  NORMAL_CRIT_CHANCE_CAP_PCT,
  NORMAL_RESIST_CAP_PCT,
  PARADOX_COOLDOWN_CAP_PCT,
  PARADOX_CRIT_CHANCE_CAP_PCT,
  PARADOX_RESIST_CAP_PCT,
} from './constants';
import { roundFixed } from './numbers';
import { resolveEquippedParadoxProfile } from './paradoxProfile';
import { resolveEquippedSocketProfile } from './socketProfile';

export interface ParadoxCombatEvaluation {
  readonly effectiveCritChancePct: number;
  readonly critChanceCapped: boolean;
  readonly critMult: number;
  readonly effectiveCooldownPct: number;
  readonly cooldownCapped: boolean;
  readonly effectiveResistCapPct: number;
  readonly energyRegenMult: number;
}

/**
 * Evaluates effective crit chance percentage (`0..100` normally; up to `300%` when a crit-cap-breaking
 * Tier 6 Paradox affix such as `overcapped_singularity` is active).
 */
export function evaluateEffectiveCritChancePct(
  stats: Stats,
  breaksCritCap: boolean,
  extraCritPct = 0,
): number {
  const raw = PLAYER.baseCritPct + (stats.critPct ?? 0) + extraCritPct;
  if (raw <= 0) return 0;
  const cap = breaksCritCap ? PARADOX_CRIT_CHANCE_CAP_PCT : NORMAL_CRIT_CHANCE_CAP_PCT;
  return roundFixed(Math.min(cap, raw));
}

/**
 * Evaluates effective cooldown reduction percentage (`0..60%` normally; up to `85%` when a
 * cooldown-cap-breaking Tier 6 Paradox affix such as `temporal_breach` is active).
 */
export function evaluateEffectiveCooldownPct(stats: Stats, breaksCooldownCap: boolean, extraPct = 0): number {
  const raw = Math.max(0, (stats.cooldownPct ?? 0) + extraPct);
  const cap = breaksCooldownCap ? PARADOX_COOLDOWN_CAP_PCT : NORMAL_COOLDOWN_CAP_PCT;
  return roundFixed(Math.min(cap, raw));
}

/** Evaluates combined socket + Tier 6 Paradox combat modifiers on an equipped loadout. */
export function evaluateParadoxCombatStats(
  baseSheetStats: Stats,
  equipped: InventoryState['equipped'],
  friction: number,
): ParadoxCombatEvaluation {
  const socketProfile = resolveEquippedSocketProfile(equipped);
  const paradoxProfile = resolveEquippedParadoxProfile(equipped, friction);

  const totalCritPct = roundFixed((baseSheetStats.critPct ?? 0) + (socketProfile.bonusStats.critPct ?? 0));
  const totalCritDamagePct = roundFixed(
    (baseSheetStats.critDamagePct ?? 0) + socketProfile.critDamagePct + socketProfile.overcritDamagePct,
  );
  const totalCooldownPct = roundFixed((baseSheetStats.cooldownPct ?? 0) + socketProfile.dodgeCooldownPct);

  const effectiveCritChancePct = evaluateEffectiveCritChancePct(
    { critPct: totalCritPct },
    paradoxProfile.breaksCritCap,
  );
  const effectiveCooldownPct = evaluateEffectiveCooldownPct(
    { cooldownPct: totalCooldownPct },
    paradoxProfile.breaksCooldownCap,
  );
  const effectiveResistCapPct = paradoxProfile.breaksResistCap
    ? PARADOX_RESIST_CAP_PCT
    : NORMAL_RESIST_CAP_PCT;
  const critMult = roundFixed(PLAYER.critMult + totalCritDamagePct / 100, 4);
  const combinedEnergyRegenPct = roundFixed(
    socketProfile.energyRegenPct + paradoxProfile.downsides.energyRegenPct,
  );
  const energyRegenMult = roundFixed(Math.max(0.1, 1 + combinedEnergyRegenPct / 100), 4);

  return {
    effectiveCritChancePct,
    critChanceCapped:
      !paradoxProfile.breaksCritCap && PLAYER.baseCritPct + totalCritPct > NORMAL_CRIT_CHANCE_CAP_PCT,
    critMult,
    effectiveCooldownPct,
    cooldownCapped: !paradoxProfile.breaksCooldownCap && totalCooldownPct > NORMAL_COOLDOWN_CAP_PCT,
    effectiveResistCapPct,
    energyRegenMult,
  };
}

export interface OvercritCascadeResult {
  readonly effectiveCritChancePct: number;
  readonly guaranteedCritTiers: number;
  readonly excessCritChancePct: number;
  readonly triggeredTiers: number;
  readonly isOvercrit: boolean;
  readonly cascadeMultiplier: number;
  readonly finalDamage: number;
  readonly expectedDamage: number;
}

/**
 * Computes deterministic overcrit cascading damage when `effectiveCritChancePct` exceeds `100%`
 * (e.g., `145%` guarantees 1 crit tier + a `45%` chance for a 2nd cascading crit tier).
 *
 * Cascade multiplier formula: `1 + tiers * (critMult - 1)` for `tiers >= 1`, `1` for `0`.
 * When `rng` is omitted, `triggeredTiers` equals `guaranteedCritTiers` deterministically.
 */
export function computeOvercritCascade(
  baseDamage: number,
  effectiveCritChancePct: number,
  critMult: number,
  rng?: Rng,
): OvercritCascadeResult {
  const safeDamage = Math.max(0, baseDamage);
  const safeCritPct = Math.max(0, effectiveCritChancePct);
  const safeCritMult = Math.max(1, critMult);

  const guaranteedCritTiers = Math.floor(safeCritPct / 100);
  const excessCritChancePct = roundFixed(safeCritPct - guaranteedCritTiers * 100);
  const rollPct = rng ? rng.next() * 100 : null;
  const bonusTier = rollPct !== null && rollPct < excessCritChancePct ? 1 : 0;
  const triggeredTiers = guaranteedCritTiers + bonusTier;

  const multForTiers = (tiers: number) => (tiers <= 0 ? 1 : roundFixed(1 + tiers * (safeCritMult - 1), 4));

  const cascadeMultiplier = multForTiers(triggeredTiers);
  const finalDamage = roundFixed(safeDamage * cascadeMultiplier);

  const pExcess = excessCritChancePct / 100;
  const expectedMult =
    (1 - pExcess) * multForTiers(guaranteedCritTiers) + pExcess * multForTiers(guaranteedCritTiers + 1);
  const expectedDamage = roundFixed(safeDamage * expectedMult);

  return {
    effectiveCritChancePct: roundFixed(safeCritPct),
    guaranteedCritTiers,
    excessCritChancePct,
    triggeredTiers,
    isOvercrit: triggeredTiers > 1 || (guaranteedCritTiers >= 1 && excessCritChancePct > 0),
    cascadeMultiplier,
    finalDamage,
    expectedDamage,
  };
}
