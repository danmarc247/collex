/** Which effect a gem has. */

import { GEM_BY_ID } from '../bases';
import type { Item } from '../types';
import { CUE_EFFECT_IDS, type CueEffectId, LENS_EFFECT_IDS, type LensEffectId } from './constants';

export function isLensEffectId(id: string): id is LensEffectId {
  return (LENS_EFFECT_IDS as readonly string[]).includes(id);
}

export function isCueEffectId(id: string): id is CueEffectId {
  return (CUE_EFFECT_IDS as readonly string[]).includes(id);
}

/** Extracts the canonical Lens effect id from a gem `Item` (from `effects` or `base`). */
export function resolveGemLensEffect(
  gem: Pick<Item, 'kind' | 'base' | 'effects'> | null,
): LensEffectId | null {
  if (gem?.kind !== 'lens') return null;
  for (const fx of gem.effects) {
    if (isLensEffectId(fx)) return fx;
  }
  const baseDef = GEM_BY_ID.get(gem.base);
  if (baseDef && isLensEffectId(baseDef.effect)) return baseDef.effect;
  return null;
}

/** Extracts the canonical Cue effect id from a gem `Item` (from `effects` or `base`). */
export function resolveGemCueEffect(gem: Pick<Item, 'kind' | 'base' | 'effects'> | null): CueEffectId | null {
  if (gem?.kind !== 'cue') return null;
  for (const fx of gem.effects) {
    if (isCueEffectId(fx)) return fx;
  }
  const baseDef = GEM_BY_ID.get(gem.base);
  if (baseDef && isCueEffectId(baseDef.effect)) return baseDef.effect;
  return null;
}
