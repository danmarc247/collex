/** Sector II rare affixes: lookup, phase window and damage after the shield. */

import { ACT2_AFFIX_ALIASES, ACT2_AFFIX_DEFS, type Act2AffixDef } from './affixes.data';

/** Resolves a Sector II affix id, display name, or alias case-insensitively. */
export function resolveAct2Affix(affixKey: string): Act2AffixDef | undefined {
  const id = ACT2_AFFIX_ALIASES[affixKey.trim().toLowerCase()];
  return id ? ACT2_AFFIX_DEFS[id] : undefined;
}

/** Deterministic check whether a `phased` affix window is active at the given simulation step. */
export function isAct2PhaseWindowActive(affix: Act2AffixDef | null, stepIndex: number): boolean {
  if (!affix || affix.phaseCycleSteps <= 0 || affix.phaseActiveSteps <= 0) return false;
  const normalizedStep = Math.max(0, Math.floor(stepIndex));
  return normalizedStep % affix.phaseCycleSteps < affix.phaseActiveSteps;
}

export interface Act2DamageResolutionInput {
  readonly hp: number;
  readonly shield: number;
  readonly rawDamage: number;
  readonly armor: number;
  readonly phasedActive?: boolean;
  readonly phaseDamageReduction?: number;
}

export interface Act2DamageResolutionResult {
  readonly nextHp: number;
  readonly nextShield: number;
  readonly shieldAbsorbed: number;
  readonly hpDamage: number;
  readonly mitigatedDamage: number;
}

/**
 * Resolves deterministic incoming damage against armor, active phase mitigation,
 * and ferro-shield absorption before health depletion.
 */
export function applyAct2ShieldAbsorption(input: Act2DamageResolutionInput): Act2DamageResolutionResult {
  const positiveDamage = Math.max(0, input.rawDamage);
  const armorMitigated = Math.max(1, positiveDamage - Math.max(0, input.armor));
  const phaseMult = input.phasedActive
    ? Math.max(0.15, 1 - Math.max(0, Math.min(0.85, input.phaseDamageReduction ?? 0)))
    : 1;
  const mitigatedDamage = positiveDamage <= 0 ? 0 : Math.max(1, Math.round(armorMitigated * phaseMult));

  const currentShield = Math.max(0, input.shield);
  const shieldAbsorbed = Math.min(currentShield, mitigatedDamage);
  const nextShield = currentShield - shieldAbsorbed;
  const hpDamage = mitigatedDamage - shieldAbsorbed;
  const nextHp = Math.max(0, input.hp - hpDamage);

  return {
    nextHp,
    nextShield,
    shieldAbsorbed,
    hpDamage,
    mitigatedDamage,
  };
}
