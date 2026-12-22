/** Sum of all Lens, Cue and pair bonuses on a frame or a loadout. */

import { type InventoryState, ITEM_SLOTS, type Item, STAT_KEYS, type Stats } from '../types';
import type { CueEffectId, LensEffectId } from './constants';
import { resolveGemCueEffect, resolveGemLensEffect } from './gemEffects';
import { CUE_MODIFIER_PROFILES, LENS_MODIFIER_PROFILES } from './gemEffects.data';
import { roundFixed } from './numbers';
import { resolvePairSynergy } from './synergies';
import type { SocketPairSynergy } from './synergies.data';

export interface ResolvedSocketProfile {
  readonly lensEffects: readonly LensEffectId[];
  readonly cueEffects: readonly CueEffectId[];
  readonly synergies: readonly SocketPairSynergy[];
  readonly attackSpeedPct: number;
  readonly thermalConversionPct: number;
  readonly critDamagePct: number;
  readonly moveSpeedPct: number;
  readonly compliancePct: number;
  readonly dodgeCooldownPct: number;
  readonly energyRegenPct: number;
  readonly resourceDrainOnMiss: number;
  readonly fragilityBonusPct: number;
  readonly overcritDamagePct: number;
  readonly multiHitCount: number;
  readonly multiHitDamageSharePct: number;
  readonly bonusStats: Stats;
}

function emptySocketProfile(): ResolvedSocketProfile {
  return {
    lensEffects: [],
    cueEffects: [],
    synergies: [],
    attackSpeedPct: 0,
    thermalConversionPct: 0,
    critDamagePct: 0,
    moveSpeedPct: 0,
    compliancePct: 0,
    dodgeCooldownPct: 0,
    energyRegenPct: 0,
    resourceDrainOnMiss: 0,
    fragilityBonusPct: 0,
    overcritDamagePct: 0,
    multiHitCount: 1,
    multiHitDamageSharePct: 100,
    bonusStats: {},
  };
}

function accumulateFrameSockets(items: readonly (Item | null | undefined)[]): ResolvedSocketProfile {
  const lensEffects: LensEffectId[] = [];
  const cueEffects: CueEffectId[] = [];
  const synergies: SocketPairSynergy[] = [];
  const seenSynergyIds = new Set<string>();
  const bonusStats: Stats = {};

  let attackSpeedPct = 0;
  let thermalConversionPct = 0;
  let critDamagePct = 0;
  let moveSpeedPct = 0;
  let compliancePct = 0;
  let dodgeCooldownPct = 0;
  let energyRegenPct = 0;
  let resourceDrainOnMiss = 0;
  let fragilityBonusPct = 0;
  let overcritDamagePct = 0;
  let multiHitCount = 1;
  let multiHitDamageSharePct = 100;

  for (const item of items) {
    if (!item?.sockets) continue;
    const lensFx = resolveGemLensEffect(item.sockets.lens);
    const cueFx = resolveGemCueEffect(item.sockets.cue);

    if (lensFx) {
      if (!lensEffects.includes(lensFx)) lensEffects.push(lensFx);
      const profile = LENS_MODIFIER_PROFILES[lensFx];
      attackSpeedPct = roundFixed(attackSpeedPct + profile.attackSpeedPct);
      thermalConversionPct = roundFixed(thermalConversionPct + profile.thermalConversionPct);
      critDamagePct = roundFixed(critDamagePct + profile.critDamagePct);
      moveSpeedPct = roundFixed(moveSpeedPct + profile.moveSpeedPct);
      compliancePct = roundFixed(compliancePct + profile.compliancePct);
      if (profile.multiHitCount > multiHitCount) {
        multiHitCount = profile.multiHitCount;
        multiHitDamageSharePct = profile.multiHitDamageSharePct;
      }
    }

    if (cueFx) {
      if (!cueEffects.includes(cueFx)) cueEffects.push(cueFx);
      const profile = CUE_MODIFIER_PROFILES[cueFx];
      critDamagePct = roundFixed(critDamagePct + profile.critDamagePct);
      energyRegenPct = roundFixed(energyRegenPct + profile.energyRegenPct);
      dodgeCooldownPct = roundFixed(dodgeCooldownPct + profile.dodgeCooldownPct);
      resourceDrainOnMiss = roundFixed(resourceDrainOnMiss + profile.resourceDrainOnMiss);
      fragilityBonusPct = roundFixed(fragilityBonusPct + profile.fragilityBonusPct);
    }

    const synergy = resolvePairSynergy(lensFx, cueFx);
    if (synergy && !seenSynergyIds.has(synergy.id)) {
      seenSynergyIds.add(synergy.id);
      synergies.push(synergy);
      for (const key of STAT_KEYS) {
        const val = synergy.stats[key];
        if (val !== undefined) {
          bonusStats[key] = roundFixed((bonusStats[key] ?? 0) + val);
        }
      }
      attackSpeedPct = roundFixed(attackSpeedPct + (synergy.stats.attackSpeedPct ?? 0));
      critDamagePct = roundFixed(critDamagePct + (synergy.stats.critDamagePct ?? 0));
      moveSpeedPct = roundFixed(moveSpeedPct + (synergy.stats.moveSpeedPct ?? 0));
      dodgeCooldownPct = roundFixed(dodgeCooldownPct + (synergy.stats.cooldownPct ?? 0));
      thermalConversionPct = roundFixed(thermalConversionPct + synergy.extra.thermalConversionPct);
      energyRegenPct = roundFixed(energyRegenPct + synergy.extra.energyRegenPct);
      compliancePct = roundFixed(compliancePct + synergy.extra.compliancePct);
      overcritDamagePct = roundFixed(overcritDamagePct + synergy.extra.overcritDamagePct);
    }
  }

  return {
    lensEffects,
    cueEffects,
    synergies,
    attackSpeedPct,
    thermalConversionPct,
    critDamagePct,
    moveSpeedPct,
    compliancePct,
    dodgeCooldownPct,
    energyRegenPct,
    resourceDrainOnMiss,
    fragilityBonusPct,
    overcritDamagePct,
    multiHitCount,
    multiHitDamageSharePct,
    bonusStats,
  };
}

/** Resolves all Lens, Cue, and pair synergy modifiers on a single gear frame. */
export function resolveFrameSocketProfile(frame: Item | null | undefined): ResolvedSocketProfile {
  if (!frame) return emptySocketProfile();
  return accumulateFrameSockets([frame]);
}

/** Resolves aggregated Lens, Cue, and pair synergy modifiers across all equipped gear slots. */
export function resolveEquippedSocketProfile(equipped: InventoryState['equipped']): ResolvedSocketProfile {
  return accumulateFrameSockets(ITEM_SLOTS.map((slot) => equipped[slot]));
}
