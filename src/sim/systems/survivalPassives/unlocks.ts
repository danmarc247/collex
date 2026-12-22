/** Which passives level, worn items and Zones unlock. */
import { type ItemSlot, STAT_KEYS, type Stats } from '../../items';
import {
  PASSIVE_DEFS,
  type PassiveUnlockSource,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from './passives.data';
import { makePassiveRecord, type PassiveSkillsState, parsePassiveId } from './state';

export interface PassiveGrantItemLike {
  readonly base?: string;
  readonly effects?: readonly string[];
  readonly affixes?: readonly { readonly id: string }[];
  readonly passives?: readonly SurvivalPassiveId[];
  readonly sockets?: {
    readonly lens?: PassiveGrantItemLike | null;
    readonly cue?: PassiveGrantItemLike | null;
  } | null;
}

export interface PassiveUnlockInput {
  readonly equipped?:
    | Partial<Record<ItemSlot, PassiveGrantItemLike | null>>
    | readonly (PassiveGrantItemLike | null | undefined)[];
  readonly rigModules?: readonly (PassiveGrantItemLike | SurvivalPassiveId | string | null | undefined)[];
  readonly level?: number;
  readonly explicit?: readonly SurvivalPassiveId[];
  readonly targetStats?: Stats;
}

function collectFromItem(
  item: PassiveGrantItemLike | null | undefined,
  source: PassiveUnlockSource,
  grant: (id: SurvivalPassiveId, src: PassiveUnlockSource) => void,
): void {
  if (!item) return;
  const fromBase = parsePassiveId(item.base);
  if (fromBase) grant(fromBase, source);
  if (item.passives) {
    for (const p of item.passives) {
      const parsed = parsePassiveId(p);
      if (parsed) grant(parsed, source);
    }
  }
  if (item.effects) {
    for (const eff of item.effects) {
      const parsed = parsePassiveId(eff);
      if (parsed) grant(parsed, source);
    }
  }
  if (item.affixes) {
    for (const aff of item.affixes) {
      const parsed = parsePassiveId(aff.id);
      if (parsed) grant(parsed, source);
    }
  }
  if (item.sockets) {
    collectFromItem(item.sockets.lens, 'rig', grant);
    collectFromItem(item.sockets.cue, 'rig', grant);
  }
}

/**
 * Recomputes unlocked survival passives from equipped items, Rig Frame modules,
 * `Run.level` milestones, and explicit grants, and returns aggregated static defensive stats.
 */
export function recomputePassiveUnlocks(state: PassiveSkillsState, input: PassiveUnlockInput): Stats {
  const nextSources = makePassiveRecord<PassiveUnlockSource[]>(() => []);

  const grant = (id: SurvivalPassiveId, src: PassiveUnlockSource) => {
    const arr = nextSources[id];
    if (!arr.includes(src)) arr.push(src);
  };

  if (input.equipped) {
    const items = Array.isArray(input.equipped)
      ? input.equipped
      : Object.values(input.equipped as Partial<Record<ItemSlot, PassiveGrantItemLike | null>>);
    for (const item of items) {
      collectFromItem(item, 'item', grant);
    }
  }

  if (input.rigModules) {
    for (const mod of input.rigModules) {
      if (!mod) continue;
      if (typeof mod === 'string') {
        const parsed = parsePassiveId(mod);
        if (parsed) grant(parsed, 'rig');
      } else {
        collectFromItem(mod, 'rig', grant);
      }
    }
  }

  if (input.level !== undefined) {
    for (const id of SURVIVAL_PASSIVE_IDS) {
      const milestone = PASSIVE_DEFS[id].unlockLevel;
      if (milestone !== null && input.level >= milestone) {
        grant(id, 'level');
      }
    }
  }

  if (input.explicit) {
    for (const id of input.explicit) {
      const parsed = parsePassiveId(id);
      if (parsed) grant(parsed, 'debug');
    }
  }

  const staticBonuses: Stats = {};
  for (const id of SURVIVAL_PASSIVE_IDS) {
    const srcs = nextSources[id];
    const isUnlocked = srcs.length > 0;
    state.unlocked[id] = isUnlocked;
    state.sources[id] = srcs;
    if (isUnlocked) {
      const defStats = PASSIVE_DEFS[id].staticStats;
      for (const k of STAT_KEYS) {
        const v = defStats[k];
        if (v !== undefined) {
          staticBonuses[k] = (staticBonuses[k] ?? 0) + v;
        }
      }
    } else {
      clearLockedPassiveState(state, id);
    }
  }

  if (input.targetStats) {
    for (const k of STAT_KEYS) {
      const v = staticBonuses[k];
      if (v !== undefined) {
        input.targetStats[k] = (input.targetStats[k] ?? 0) + v;
      }
    }
  }

  return staticBonuses;
}

function clearLockedPassiveState(state: PassiveSkillsState, id: SurvivalPassiveId): void {
  switch (id) {
    case 'reactive_carapace':
      state.carapaceStacks = 0;
      state.carapaceSteps = 0;
      break;
    case 'evade_phase':
      state.evadePhaseSteps = 0;
      state.evadeDeflectReady = false;
      break;
    case 'adrenaline_surge':
      state.adrenalineActive = false;
      state.dodgeCooldownCarry = 0;
      break;
    case 'reinforced_bulkhead':
      state.overShield = 0;
      state.overShieldMax = 0;
      state.overShieldGraceSteps = 0;
      break;
    case 'emergency_capacitor':
    case 'kinetic_siphon':
      if (!state.unlocked.emergency_capacitor && !state.unlocked.kinetic_siphon) {
        state.capacitorShield = 0;
        state.capacitorShieldMax = 0;
        state.capacitorShieldSteps = 0;
      }
      break;
    case 'thermal_grounding':
    case 'auto_stim_injector':
      break;
  }
}
