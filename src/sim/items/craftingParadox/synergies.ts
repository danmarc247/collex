/** Which pair bonuses a frame or a loadout has. */

import { type InventoryState, ITEM_SLOTS, type Item, STAT_KEYS, type Stats } from '../types';
import type { CueEffectId, LensEffectId } from './constants';
import { resolveGemCueEffect, resolveGemLensEffect } from './gemEffects';
import { roundFixed } from './numbers';
import {
  SOCKET_PAIR_SYNERGY_BY_KEY,
  type SocketPairSynergy,
  type SocketPairSynergyExtra,
} from './synergies.data';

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

export interface EquippedPairSynergySummary {
  readonly synergies: readonly SocketPairSynergy[];
  readonly stats: Stats;
  readonly extra: SocketPairSynergyExtra;
}

/** Resolves all unique active Lens+Cue pair synergies across an equipped loadout. */
export function resolveEquippedPairSynergies(
  equipped: InventoryState['equipped'],
): EquippedPairSynergySummary {
  const synergies: SocketPairSynergy[] = [];
  const seenIds = new Set<string>();
  const stats: Stats = {};
  let thermalConversionPct = 0;
  let energyRegenPct = 0;
  let compliancePct = 0;
  let overcritDamagePct = 0;

  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    const synergy = resolveFramePairSynergy(item);
    if (!synergy || seenIds.has(synergy.id)) continue;
    seenIds.add(synergy.id);
    synergies.push(synergy);
    for (const key of STAT_KEYS) {
      const val = synergy.stats[key];
      if (val !== undefined) {
        stats[key] = roundFixed((stats[key] ?? 0) + val);
      }
    }
    thermalConversionPct = roundFixed(thermalConversionPct + synergy.extra.thermalConversionPct);
    energyRegenPct = roundFixed(energyRegenPct + synergy.extra.energyRegenPct);
    compliancePct = roundFixed(compliancePct + synergy.extra.compliancePct);
    overcritDamagePct = roundFixed(overcritDamagePct + synergy.extra.overcritDamagePct);
  }

  return {
    synergies,
    stats,
    extra: {
      thermalConversionPct,
      energyRegenPct,
      compliancePct,
      overcritDamagePct,
    },
  };
}
