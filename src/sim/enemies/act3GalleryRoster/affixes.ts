/** Sector III rare affixes: lookup, elite roll and damage taken under the prism pulse, armor and shield. */

import { createRng, deriveSeed } from '../../core';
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
