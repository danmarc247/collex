/** Sector III rare affixes: lookup, elite roll and damage taken under the prism pulse, armor and shield. */

import { createRng, deriveSeed } from '../../rng';
import { ACT3_AFFIX_ALIASES, ACT3_AFFIX_DEFS, type Act3AffixDef } from './affixes.data';
import { ACT3_AFFIX_IDS } from './ids';

/** Resolves a Sector III affix id, display name, or alias case-insensitively. */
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
