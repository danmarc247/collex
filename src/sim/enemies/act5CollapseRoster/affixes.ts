/** Sector V rare affixes: lookup and elite roll. */

import { createRng, deriveSeed } from '../../core';
import { ACT5_AFFIX_ALIASES, ACT5_AFFIX_DEFS, type Act5AffixDef } from './affixes.data';
import { ACT5_AFFIX_IDS } from './ids';

/** Resolves a Sector V affix id, display name, or alias case-insensitively. */
export function resolveAct5Affix(affixKey: string): Act5AffixDef | undefined {
  const id = ACT5_AFFIX_ALIASES[affixKey.trim().toLowerCase()];
  return id ? ACT5_AFFIX_DEFS[id] : undefined;
}

/** Deterministically assigns a Signal Collapse rare affix pack from a seed and zone tag. */
export function rollAct5EliteAffix(seed: number, zoneTag = 'synaptic_cortex'): Act5AffixDef {
  const rng = createRng(deriveSeed(seed, `act5_elite_affix:${zoneTag}`));
  const id = rng.pick(ACT5_AFFIX_IDS);
  return ACT5_AFFIX_DEFS[id];
}
