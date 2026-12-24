/** Sector IV rare affixes: lookup, elite roll and damage taken under the bleach pulse, armor and shield. */

import { createRng, deriveSeed } from '../../core';
import { ACT4_AFFIX_ALIASES, ACT4_AFFIX_DEFS, type Act4AffixDef } from './affixes.data';
import { ACT4_AFFIX_IDS } from './ids';

/** Resolves a Sector IV affix id, display name, or alias case-insensitively. */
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
