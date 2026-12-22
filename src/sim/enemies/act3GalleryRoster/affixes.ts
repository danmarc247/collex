/** Act III rare affixes: lookup, elite roll and damage taken under the prism pulse, armor and shield. */

import { createRng, deriveSeed } from '../../rng';
import type { AilmentKind } from '../roster';
import { ACT3_AFFIX_ALIASES, ACT3_AFFIX_DEFS, type Act3AffixDef } from './affixes.data';
import { ACT3_AFFIX_IDS } from './ids';

/** Resolves an Act III affix id, display name, or alias case-insensitively. */
export function resolveAct3Affix(affixKey: string): Act3AffixDef | undefined {
  const id = ACT3_AFFIX_ALIASES[affixKey.trim().toLowerCase()];
  return id ? ACT3_AFFIX_DEFS[id] : undefined;
}

/** Deterministically assigns a Gallery/Optic rare affix pack from a seed and zone tag. */
export function rollAct3EliteAffix(seed: number, zoneTag = 'gallery'): Act3AffixDef {
  const rng = createRng(deriveSeed(seed, `act3_elite_affix:${zoneTag}`));
  const id = rng.pick(ACT3_AFFIX_IDS);
  return ACT3_AFFIX_DEFS[id];
}

/** Deterministic check whether a Prism-Shielded invulnerability pulse is active at the given step. */
export function isAct3PrismShieldPulseActive(affix: Act3AffixDef | null, stepIndex: number): boolean {
  if (!affix || affix.pulseCycleSteps <= 0 || affix.pulseInvulnSteps <= 0) return false;
  const normalizedStep = Math.max(0, Math.floor(stepIndex));
  return normalizedStep % affix.pulseCycleSteps < affix.pulseInvulnSteps;
}

export interface Act3OpticMitigationInput {
  readonly hp: number;
  readonly shield: number;
  readonly rawDamage: number;
  readonly armor: number;
  readonly affix: Act3AffixDef | null;
  readonly stepIndex: number;
  readonly incomingStatusKind?: AilmentKind | null;
  readonly incomingStatusBuildup?: number;
}

export interface Act3OpticMitigationResult {
  readonly invulnerable: boolean;
  readonly nextHp: number;
  readonly nextShield: number;
  readonly shieldAbsorbed: number;
  readonly hpDamage: number;
  readonly mitigatedDamage: number;
  readonly appliedStatusBuildup: number;
  readonly reflectedStatusKind: AilmentKind | null;
  readonly reflectedStatusBuildup: number;
}

/**
 * Resolves incoming damage and status buildup against Act III Prism-Shielded
 * invulnerability pulses, status reflection, armor, and shield absorption.
 */
export function applyAct3OpticMitigation(input: Act3OpticMitigationInput): Act3OpticMitigationResult {
  const pulseActive = isAct3PrismShieldPulseActive(input.affix, input.stepIndex);
  const statusKind = input.incomingStatusKind ?? null;
  const statusBuildup = Math.max(0, input.incomingStatusBuildup ?? 0);

  if (pulseActive) {
    const reflects = Boolean(input.affix?.reflectsStatusBuildup);
    const reflectRatio = input.affix?.statusReflectRatio ?? 0;
    return {
      invulnerable: true,
      nextHp: input.hp,
      nextShield: input.shield,
      shieldAbsorbed: 0,
      hpDamage: 0,
      mitigatedDamage: 0,
      appliedStatusBuildup: 0,
      reflectedStatusKind: reflects && statusBuildup > 0 ? statusKind : null,
      reflectedStatusBuildup: reflects ? Number((statusBuildup * reflectRatio).toFixed(3)) : 0,
    };
  }

  const positiveDamage = Math.max(0, input.rawDamage);
  const mitigatedDamage =
    positiveDamage <= 0 ? 0 : Math.max(1, Math.round(positiveDamage - Math.max(0, input.armor)));
  const currentShield = Math.max(0, input.shield);
  const shieldAbsorbed = Math.min(currentShield, mitigatedDamage);
  const nextShield = currentShield - shieldAbsorbed;
  const hpDamage = mitigatedDamage - shieldAbsorbed;
  const nextHp = Math.max(0, input.hp - hpDamage);

  return {
    invulnerable: false,
    nextHp,
    nextShield,
    shieldAbsorbed,
    hpDamage,
    mitigatedDamage,
    appliedStatusBuildup: statusBuildup,
    reflectedStatusKind: null,
    reflectedStatusBuildup: 0,
  };
}
