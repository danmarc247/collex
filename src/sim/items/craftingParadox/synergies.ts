/** Which pair bonus a frame has. */

import type { Item } from '../types';
import type { CueEffectId, LensEffectId } from './constants';
import { resolveGemCueEffect, resolveGemLensEffect } from './gemEffects';
import { SOCKET_PAIR_SYNERGY_BY_KEY, type SocketPairSynergy } from './synergies.data';

/** Resolves the pair synergy for a `(lens, cue)` effect combination. */
export function resolvePairSynergy(
  lens: LensEffectId | null,
  cue: CueEffectId | null,
): SocketPairSynergy | null {
  if (!lens || !cue) return null;
  return SOCKET_PAIR_SYNERGY_BY_KEY.get(`${lens}+${cue}`) ?? null;
}

/** Resolves the active pair synergy on a single socketed gear frame. */
export function resolveFramePairSynergy(frame: Pick<Item, 'sockets'> | null): SocketPairSynergy | null {
  if (!frame?.sockets) return null;
  const lens = resolveGemLensEffect(frame.sockets.lens);
  const cue = resolveGemCueEffect(frame.sockets.cue);
  return resolvePairSynergy(lens, cue);
}
