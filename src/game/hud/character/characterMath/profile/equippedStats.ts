/** Stats, resistances and passive unlocks that come from the equipment. */

import { ITEM_SLOTS, STAT_KEYS, type Stats } from '../../../../../sim/items';
import type { ResistStatKey } from '../../../../../sim/systems/ailments';
import {
  createPassiveSkillsState,
  PASSIVE_DEFS,
  type PassiveSkillsState,
  recomputePassiveUnlocks,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from '../../../../../sim/systems/survivalPassives';
import type { Equipped } from '../equipping';
import { finiteOrZero } from '../numbers';
import type { CombatStatsInput, SkillEquipItemLike } from '../skillTypes';
import type { CombatProfileInput } from './types';

export function normalizeEquipped(equipped?: Equipped): Equipped {
  return {
    weapon: equipped?.weapon ?? null,
    head: equipped?.head ?? null,
    chest: equipped?.chest ?? null,
    gloves: equipped?.gloves ?? null,
    boots: equipped?.boots ?? null,
    lanyard: equipped?.lanyard ?? null,
  };
}

export function collectEquippedResistance(equipped: Equipped, key: ResistStatKey): number {
  let total = 0;
  const addFromItem = (item: SkillEquipItemLike | null | undefined): void => {
    if (!item) return;
    total += finiteOrZero(item.stats?.[key]);
    if (Array.isArray(item.affixes)) {
      for (const af of item.affixes) {
        if ((af.stat as string) === key) total += finiteOrZero(af.value);
      }
    }
    if (item.sockets) {
      addFromItem(item.sockets.lens);
      addFromItem(item.sockets.cue);
    }
  };
  for (const slot of ITEM_SLOTS) {
    addFromItem(equipped[slot] as SkillEquipItemLike | null);
  }
  return total;
}

function collectPassiveStaticStats(unlocked: Readonly<Record<SurvivalPassiveId, boolean>>): Stats {
  const staticStats: Stats = {};
  for (const id of SURVIVAL_PASSIVE_IDS) {
    if (!unlocked[id]) continue;
    const defStats = PASSIVE_DEFS[id].staticStats;
    for (const k of STAT_KEYS) {
      const val = defStats[k];
      if (val !== undefined) staticStats[k] = (staticStats[k] ?? 0) + val;
    }
  }
  return staticStats;
}

export function resolvePassivesSnapshot(
  equipped: Equipped,
  level: number,
  input: CombatProfileInput,
): { state: PassiveSkillsState; staticStats: Stats } {
  if (input.passives) {
    return { state: input.passives, staticStats: collectPassiveStaticStats(input.passives.unlocked) };
  }

  const state = createPassiveSkillsState();
  recomputePassiveUnlocks(state, {
    equipped,
    rigModules: input.rigModules,
    level,
    explicit: input.explicitPassives,
  });

  if (input.unlockedPassives) {
    for (const id of SURVIVAL_PASSIVE_IDS) {
      const entry = input.unlockedPassives[id];
      if (!entry) continue;
      if (entry === true) {
        state.unlocked[id] = true;
        if (state.sources[id].length === 0) state.sources[id] = ['debug'];
      } else if (Array.isArray(entry) && entry.length > 0) {
        state.unlocked[id] = true;
        for (const src of entry) {
          if (!state.sources[id].includes(src)) state.sources[id].push(src);
        }
      }
    }
  }

  return { state, staticStats: collectPassiveStaticStats(state.unlocked) };
}

export function mergeStats(base: CombatStatsInput, extra: Stats): CombatStatsInput {
  const out: CombatStatsInput = { ...base };
  for (const k of STAT_KEYS) {
    const val = extra[k];
    if (val !== undefined) out[k] = (out[k] ?? 0) + val;
  }
  return out;
}
