import type { SkillId } from '../../core';
import type { Sim } from '../../world/sim';
import { Inventory } from '../../world/traits';
import { resolveSkillEligibility } from './eligibility';
import { isSkillId } from './isSkillId';
import {
  assignSkill,
  cancelActiveSkill,
  emptySkillSlot,
  getSkillLoadout,
  isValidSlotIndex,
  SLOT_COUNT,
  syncGrantedSkills,
} from './loadout';
import { noteKeyChoice } from './starterPair';
import type { EquippedItemsMap, SkillLoadoutSaveSlots, SkillSlotIndex } from './types';

/**
 * Pure simulation command helper: assigns an eligible skill (or `null` to clear) to hotbar slot `0..3`.
 * Auto-swaps if the skill is already bound in another slot. Rejects ineligible skills cleanly without mutating state.
 */
export function assignSkillToSlot(
  sim: Sim,
  slotIndex: SkillSlotIndex | number,
  skillId: SkillId | string | null,
): boolean {
  if (!isValidSlotIndex(slotIndex)) return false;
  const loadout = getSkillLoadout(sim);
  const last = loadout.slots[slotIndex].skillId;
  if (skillId === null) {
    noteKeyChoice(sim, last, null);
    return assignSkill(loadout, slotIndex, null);
  }
  const elig = resolveSkillEligibility(sim, skillId);
  if (!elig.eligible || !isSkillId(skillId)) {
    return false;
  }
  noteKeyChoice(sim, last, skillId);
  return assignSkill(loadout, slotIndex, skillId, {
    sourceItemId: elig.sourceItemId ?? null,
    sourceSlot: elig.sourceSlot ?? null,
  });
}

/** Serializes the active 1-4 skill hotbar bindings into a plain 4-tuple for save persistence. */
export function serializeSkillLoadout(sim: Sim): SkillLoadoutSaveSlots {
  const loadout = getSkillLoadout(sim);
  return [
    loadout.slots[0].skillId,
    loadout.slots[1].skillId,
    loadout.slots[2].skillId,
    loadout.slots[3].skillId,
  ];
}

/**
 * Restores persisted 1-4 skill slot bindings onto `sim`, re-validating every slot against
 * current equipped gear and Chassis Profile unlock level so stale or tampered bindings are cleared safely.
 * If `slots` is null/undefined, falls back to syncing equipped item-granted skills.
 */
export function applySkillLoadoutSave(
  sim: Sim,
  slots: readonly (string | null)[] | null | undefined,
): SkillLoadoutSaveSlots {
  const loadout = getSkillLoadout(sim);
  cancelActiveSkill(loadout);
  loadout.cooldowns = {};
  for (let i = 0; i < SLOT_COUNT; i++) {
    loadout.slots[i as SkillSlotIndex] = emptySkillSlot();
  }
  if (!slots) {
    const inv = sim.world.get(Inventory);
    if (inv) {
      syncGrantedSkills(loadout, inv.equipped as unknown as EquippedItemsMap);
    }
    return serializeSkillLoadout(sim);
  }
  const seen = new Set<SkillId>();
  for (let i = 0; i < SLOT_COUNT; i++) {
    const raw = slots[i];
    if (typeof raw !== 'string' || !isSkillId(raw) || seen.has(raw)) continue;
    const elig = resolveSkillEligibility(sim, raw);
    if (!elig.eligible) continue;
    seen.add(raw);
    assignSkill(loadout, i as SkillSlotIndex, raw, {
      sourceItemId: elig.sourceItemId ?? null,
      sourceSlot: elig.sourceSlot ?? null,
    });
  }
  return serializeSkillLoadout(sim);
}
