/** Paradox upsides and downsides that Friction switches on, per item and per loadout. */

import { type Affix, type InventoryState, ITEM_SLOTS, type Item, type StatKey, type Stats } from '../types';
import { paradoxFrictionScale } from './friction';
import { clampFriction, roundFixed } from './numbers';
import { PARADOX_AFFIX_BY_ID } from './paradoxAffixes.data';
import type { CapBreakKind, ParadoxDownsideStat } from './schemas';

export interface ActiveParadoxModifier {
  readonly affixId: string;
  readonly name: string;
  readonly active: boolean;
  readonly minFriction: number;
  readonly breaksCap: CapBreakKind | null;
  readonly upsideStat: StatKey;
  readonly upsideValue: number;
  readonly downsideStat: ParadoxDownsideStat;
  readonly downsideValue: number;
}

export interface ParadoxDownsideTotals {
  readonly armor: number;
  readonly retention: number;
  readonly moveSpeedPct: number;
  readonly energyRegenPct: number;
  readonly damageTakenPct: number;
  readonly selfDamagePctOnCrit: number;
}

export interface ResolvedParadoxProfile {
  readonly friction: number;
  readonly active: boolean;
  readonly modifiers: readonly ActiveParadoxModifier[];
  readonly breaksCritCap: boolean;
  readonly breaksCooldownCap: boolean;
  readonly breaksResistCap: boolean;
  readonly upsideStats: Stats;
  readonly downsides: ParadoxDownsideTotals;
}

function fallbackDoubleEdgedForAffix(af: Affix): {
  name: string;
  minFriction: number;
  breaksCap: CapBreakKind | null;
  downsideStat: ParadoxDownsideStat;
  downsideValue: number;
} {
  if (af.stat === 'critPct') {
    return {
      name: af.id,
      minFriction: 1,
      breaksCap: 'critPct',
      downsideStat: 'damageTakenPct',
      downsideValue: 18,
    };
  }
  if (af.stat === 'cooldownPct') {
    return {
      name: af.id,
      minFriction: 1,
      breaksCap: 'cooldownPct',
      downsideStat: 'energyRegenPct',
      downsideValue: -15,
    };
  }
  return {
    name: af.id,
    minFriction: 1,
    breaksCap: null,
    downsideStat: 'armor',
    downsideValue: -10,
  };
}

/** Resolves friction-gated double-edged Paradox modifiers on a single item. */
export function resolveItemParadoxModifiers(
  item: Item | null | undefined,
  friction: number,
): ActiveParadoxModifier[] {
  if (!item) return [];
  const clampedFriction = clampFriction(friction);
  const scale = paradoxFrictionScale(clampedFriction);
  const out: ActiveParadoxModifier[] = [];

  for (const af of item.affixes) {
    if (!af.paradox) continue;
    const spec = PARADOX_AFFIX_BY_ID.get(af.id);
    const meta = spec
      ? {
          name: spec.name,
          minFriction: spec.minFriction,
          breaksCap: spec.breaksCap,
          downsideStat: spec.doubleEdged.downsideStat,
          downsideValue: spec.doubleEdged.downsideValue,
        }
      : fallbackDoubleEdgedForAffix(af);

    const active = clampedFriction > 0 && clampedFriction >= meta.minFriction;
    const scaledDownside = active ? Math.round(meta.downsideValue * scale) : 0;

    out.push({
      affixId: af.id,
      name: meta.name,
      active,
      minFriction: meta.minFriction,
      breaksCap: active ? meta.breaksCap : null,
      upsideStat: af.stat,
      upsideValue: active ? af.value : 0,
      downsideStat: meta.downsideStat,
      downsideValue: scaledDownside,
    });
  }

  return out;
}

/**
 * Resolves all friction-gated double-edged Paradox modifiers and cap-break flags across equipped gear.
 * At `friction <= 0`, all double-edged modifiers remain dormant (`active: false`).
 */
export function resolveEquippedParadoxProfile(
  equipped: InventoryState['equipped'],
  friction: number,
): ResolvedParadoxProfile {
  const clampedFriction = clampFriction(friction);
  const modifiers: ActiveParadoxModifier[] = [];
  const upsideStats: Stats = {};
  let armorPenalty = 0;
  let retentionPenalty = 0;
  let moveSpeedPenaltyPct = 0;
  let energyRegenPenaltyPct = 0;
  let damageTakenPct = 0;
  let selfDamagePctOnCrit = 0;

  let breaksCritCap = false;
  let breaksCooldownCap = false;
  let breaksResistCap = false;

  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    for (const mod of resolveItemParadoxModifiers(item, clampedFriction)) {
      modifiers.push(mod);
      if (!mod.active) continue;
      upsideStats[mod.upsideStat] = roundFixed((upsideStats[mod.upsideStat] ?? 0) + mod.upsideValue);
      if (mod.breaksCap === 'critPct') breaksCritCap = true;
      if (mod.breaksCap === 'cooldownPct') breaksCooldownCap = true;
      if (mod.breaksCap === 'resistPct') breaksResistCap = true;

      switch (mod.downsideStat) {
        case 'armor':
          armorPenalty += mod.downsideValue;
          break;
        case 'retention':
          retentionPenalty += mod.downsideValue;
          break;
        case 'moveSpeedPct':
          moveSpeedPenaltyPct += mod.downsideValue;
          break;
        case 'energyRegenPct':
          energyRegenPenaltyPct += mod.downsideValue;
          break;
        case 'damageTakenPct':
          damageTakenPct += mod.downsideValue;
          break;
        case 'selfDamagePctOnCrit':
          selfDamagePctOnCrit += mod.downsideValue;
          break;
      }
    }
  }

  return {
    friction: clampedFriction,
    active: modifiers.some((m) => m.active),
    modifiers,
    breaksCritCap,
    breaksCooldownCap,
    breaksResistCap,
    upsideStats,
    downsides: {
      armor: armorPenalty,
      retention: retentionPenalty,
      moveSpeedPct: moveSpeedPenaltyPct,
      energyRegenPct: energyRegenPenaltyPct,
      damageTakenPct,
      selfDamagePctOnCrit,
    },
  };
}
