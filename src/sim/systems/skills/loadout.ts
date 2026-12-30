import type { SkillId } from '../../core';
import type { Sim } from '../../world/sim';
import { type ChassisProfileId, normalizeCharacterLevel } from '../chassisProfiles';
import { CHASSIS_SKILL_UNLOCKS } from '../chassisSkillGrants';
import { SKILL_DEFS } from './definitions.data';
import { isSkillId } from './isSkillId';
import { collectGrantedSkills } from './sources';
import type {
  EquippedItemsMap,
  SkillLoadoutState,
  SkillSlotIndex,
  SkillSlotState,
  SkillSourceSlot,
} from './types';

export const SLOT_COUNT = 4;

export function emptySkillSlot(): SkillSlotState {
  return {
    skillId: null,
    sourceItemId: null,
    sourceSlot: null,
    charges: 0,
    maxCharges: 0,
    cooldownSteps: 0,
    rechargeSteps: 0,
    phase: 'idle',
    phaseSteps: 0,
    channeling: false,
  };
}

/** Creates an empty 4-slot skill loadout state for the 1-2-3-4 hotbar. */
export function createSkillLoadout(): SkillLoadoutState {
  return {
    slots: [emptySkillSlot(), emptySkillSlot(), emptySkillSlot(), emptySkillSlot()],
    cooldowns: {},
    activeSlot: -1,
    castAngle: 0,
    hitEntities: [],
  };
}

export function isValidSlotIndex(slot: number): slot is SkillSlotIndex {
  return Number.isInteger(slot) && slot >= 0 && slot < SLOT_COUNT;
}

/** True when `slot` is currently executing an in-progress skill cast (windup/active/recovery). */
export function isSlotCasting(loadout: SkillLoadoutState, slot: SkillSlotIndex): boolean {
  if (loadout.activeSlot !== slot) return false;
  const s = loadout.slots[slot];
  return s.skillId !== null && s.phase !== 'idle';
}

/** Persists a slot's cooldown/charge state into `loadout.cooldowns` keyed by `SkillId`. */
export function syncCooldownRecord(loadout: SkillLoadoutState, s: SkillSlotState): void {
  if (!s.skillId) return;
  if (s.charges >= s.maxCharges && s.cooldownSteps === 0 && s.rechargeSteps === 0) {
    if (loadout.cooldowns) delete loadout.cooldowns[s.skillId];
    return;
  }
  loadout.cooldowns ??= {};
  loadout.cooldowns[s.skillId] = {
    charges: s.charges,
    maxCharges: s.maxCharges,
    cooldownSteps: s.cooldownSteps,
    rechargeSteps: s.rechargeSteps,
  };
}

function buildBoundSlot(
  loadout: SkillLoadoutState,
  skillId: SkillId,
  sourceItemId: number | null,
  sourceSlot: SkillSourceSlot | null,
): SkillSlotState {
  const def = SKILL_DEFS[skillId];
  const saved = loadout.cooldowns?.[skillId];
  const charges = saved ? Math.max(0, Math.min(def.maxCharges, saved.charges)) : def.maxCharges;
  const rechargeSteps = saved && charges < def.maxCharges ? Math.max(0, saved.rechargeSteps) : 0;
  const cooldownSteps = charges === 0 ? rechargeSteps : 0;
  return {
    skillId,
    sourceItemId,
    sourceSlot,
    charges,
    maxCharges: def.maxCharges,
    cooldownSteps,
    rechargeSteps,
    phase: 'idle',
    phaseSteps: 0,
    channeling: false,
  };
}

export function clearSlot(loadout: SkillLoadoutState, slot: SkillSlotIndex): void {
  if (loadout.pending?.slot === slot) loadout.pending = undefined;
  const cur = loadout.slots[slot];
  syncCooldownRecord(loadout, cur);
  if (loadout.activeSlot === slot || cur.channeling) {
    if (loadout.activeSlot === slot) {
      loadout.activeSlot = -1;
      loadout.hitEntities = [];
    }
  }
  loadout.slots[slot] = emptySkillSlot();
}

/**
 * Synchronizes hotbar slots 0..3 with currently equipped items and socketed lens/cue modules.
 * Preserves existing slot bindings and cooldowns for items that stay equipped, removes unequipped
 * skills (canceling any active channel immediately), and assigns new skills to the first open slot.
 */
export function syncGrantedSkills(
  loadout: SkillLoadoutState,
  equippedOrInv: EquippedItemsMap | { equipped: EquippedItemsMap },
  chassisCtx?: { readonly chassisProfileId: ChassisProfileId; readonly characterLevel: number },
): void {
  const equipped = 'equipped' in equippedOrInv ? equippedOrInv.equipped : equippedOrInv;
  const grants = collectGrantedSkills(equipped);
  const chassisLevel = chassisCtx !== undefined ? normalizeCharacterLevel(chassisCtx.characterLevel) : 0;
  const chassisGrants = chassisCtx !== undefined ? CHASSIS_SKILL_UNLOCKS[chassisCtx.chassisProfileId] : null;
  const isChassisUnlocked = (skillId: SkillId): boolean =>
    chassisGrants?.some((entry) => entry.skillId === skillId && chassisLevel >= entry.unlockLevel) ?? false;

  // 1. Update or remove any bound item-granted skill whose granting item or socket module changed.
  //    Chassis-unlocked bindings (sourceItemId === null && sourceSlot === null) are preserved.
  for (let i = 0; i < SLOT_COUNT; i++) {
    const idx = i as SkillSlotIndex;
    const s = loadout.slots[idx];
    if (s.skillId === null) continue;
    if (s.sourceItemId === null && s.sourceSlot === null) continue;
    const stillGranted = grants.some(
      (g) => g.skillId === s.skillId && g.sourceItemId === s.sourceItemId && g.sourceSlot === s.sourceSlot,
    );
    if (!stillGranted) {
      const replacement = grants.find((g) => g.skillId === s.skillId);
      if (replacement) {
        s.sourceItemId = replacement.sourceItemId;
        s.sourceSlot = replacement.sourceSlot;
      } else if (isChassisUnlocked(s.skillId)) {
        s.sourceItemId = null;
        s.sourceSlot = null;
      } else {
        clearSlot(loadout, idx);
      }
    }
  }

  // 2. Auto-assign newly equipped skills to the first free slot 0..3.
  for (const g of grants) {
    if (g.sourceSlot !== 'lens' && g.sourceSlot !== 'cue' && equipped[g.sourceSlot]?.reserveAction) continue;
    const alreadyBound = loadout.slots.some((s) => s.skillId === g.skillId);
    if (alreadyBound) continue;
    const freeIdx = loadout.slots.findIndex((s) => s.skillId === null);
    if (freeIdx < 0) break;
    loadout.slots[freeIdx as SkillSlotIndex] = buildBoundSlot(
      loadout,
      g.skillId,
      g.sourceItemId,
      g.sourceSlot,
    );
  }
}

/** Swaps two hotbar slots (0..3), rejecting swaps involving an actively casting slot. */
export function swapSkillSlots(
  loadoutOrSim: SkillLoadoutState | Sim,
  a: SkillSlotIndex | number,
  b: SkillSlotIndex | number,
): boolean {
  const loadout = 'world' in loadoutOrSim ? getSkillLoadout(loadoutOrSim) : loadoutOrSim;
  if (!isValidSlotIndex(a) || !isValidSlotIndex(b) || a === b) return false;
  if (isSlotCasting(loadout, a) || isSlotCasting(loadout, b)) return false;
  if (loadout.pending?.slot === a || loadout.pending?.slot === b) loadout.pending = undefined;
  const tmp = loadout.slots[a];
  loadout.slots[a] = loadout.slots[b];
  loadout.slots[b] = tmp;
  if (loadout.activeSlot === a) loadout.activeSlot = b;
  else if (loadout.activeSlot === b) loadout.activeSlot = a;
  return true;
}

/**
 * Assigns a skill (or null to clear) into a hotbar slot (0..3).
 * Rejects unbinding/replacing an actively casting slot, and preserves per-SkillId cooldowns.
 */
export function assignSkill(
  loadout: SkillLoadoutState,
  slot: SkillSlotIndex,
  skillId: SkillId | null,
  source?: { sourceItemId?: number | null; sourceSlot?: SkillSourceSlot | null },
): boolean {
  if (!isValidSlotIndex(slot)) return false;
  if (isSlotCasting(loadout, slot)) return false;
  if (skillId === null) {
    clearSlot(loadout, slot);
    return true;
  }
  if (!isSkillId(skillId)) return false;
  const existingIdx = loadout.slots.findIndex((s) => s.skillId === skillId);
  if (existingIdx >= 0) {
    if (existingIdx === slot) return true;
    return swapSkillSlots(loadout, slot, existingIdx as SkillSlotIndex);
  }
  clearSlot(loadout, slot);
  loadout.slots[slot] = buildBoundSlot(
    loadout,
    skillId,
    source?.sourceItemId ?? null,
    source?.sourceSlot ?? null,
  );
  return true;
}

const worldSkillLoadouts = new WeakMap<object, SkillLoadoutState>();

/** Returns the per-world active skill loadout state, initializing it on first access. */
export function getSkillLoadout(sim: Sim): SkillLoadoutState {
  let loadout = worldSkillLoadouts.get(sim.world);
  if (!loadout) {
    loadout = createSkillLoadout();
    worldSkillLoadouts.set(sim.world, loadout);
  }
  return loadout;
}

/** Cancels any in-progress active skill cast without clearing slot bindings or cooldowns. */
export function cancelActiveSkill(loadout: SkillLoadoutState): void {
  loadout.pending = undefined;
  if (isValidSlotIndex(loadout.activeSlot)) {
    const active = loadout.slots[loadout.activeSlot];
    active.phase = 'idle';
    active.phaseSteps = 0;
    active.channeling = false;
  }
  loadout.activeSlot = -1;
  loadout.hitEntities = [];
}
