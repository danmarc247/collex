/** Act IV rare affixes: lookup, elite roll and damage taken under the bleach pulse, armor and shield. */

import { createRng, deriveSeed } from '../../rng';
import type { AilmentKind } from '../roster';
import { ACT4_AFFIX_ALIASES, ACT4_AFFIX_DEFS, type Act4AffixDef } from './affixes.data';
import { ACT4_AFFIX_IDS } from './ids';

/** Resolves an Act IV affix id, display name, or alias case-insensitively. */
export function resolveAct4Affix(affixKey: string): Act4AffixDef | undefined {
  const id = ACT4_AFFIX_ALIASES[affixKey.trim().toLowerCase()];
  return id ? ACT4_AFFIX_DEFS[id] : undefined;
}

/** Deterministically assigns a Bleached Space rare affix pack from a seed and zone tag. */
export function rollAct4EliteAffix(seed: number, zoneTag = 'white_void'): Act4AffixDef {
  const rng = createRng(deriveSeed(seed, `act4_elite_affix:${zoneTag}`));
  const id = rng.pick(ACT4_AFFIX_IDS);
  return ACT4_AFFIX_DEFS[id];
}

/** Deterministic check whether a Bleached Stasis invulnerability pulse is active at the given step. */
export function isAct4BleachPulseActive(affix: Act4AffixDef | null, stepIndex: number): boolean {
  if (!affix || affix.pulseCycleSteps <= 0 || affix.pulseInvulnSteps <= 0) return false;
  const normalizedStep = Math.max(0, Math.floor(stepIndex));
  return normalizedStep % affix.pulseCycleSteps < affix.pulseInvulnSteps;
}

export interface Act4BleachMitigationInput {
  readonly hp: number;
  readonly shield: number;
  readonly rawDamage: number;
  readonly armor: number;
  readonly affix: Act4AffixDef | null;
  readonly stepIndex: number;
  readonly incomingStatusKind?: AilmentKind | null;
  readonly incomingStatusBuildup?: number;
}

export interface Act4BleachMitigationResult {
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
 * Resolves incoming damage and status buildup against Act IV Bleached Stasis pulses,
 * Reinforced damage reduction, armor, and shield absorption.
 */
export function applyAct4BleachMitigation(input: Act4BleachMitigationInput): Act4BleachMitigationResult {
  const pulseActive = isAct4BleachPulseActive(input.affix, input.stepIndex);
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
  const drMult = 1 - Math.max(0, Math.min(0.8, input.affix?.damageReductionPct ?? 0));
  const afterDr = positiveDamage * drMult;
  const mitigatedDamage =
    positiveDamage <= 0 ? 0 : Math.max(1, Math.round(afterDr - Math.max(0, input.armor)));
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
