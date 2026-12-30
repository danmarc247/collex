import type { SkillId } from '../../core';
import type { Sim } from '../../world/sim';
import { Inventory, Run } from '../../world/traits';
import {
  CHASSIS_PROFILE_IDS,
  CHASSIS_PROFILES,
  type ChassisProfileId,
  getActiveChassisProfile,
  normalizeCharacterLevel,
} from '../chassisProfiles';
import { CHASSIS_SKILL_UNLOCKS, isStarterPairSkill } from '../chassisSkillGrants';
import { SKILL_DEFS } from './definitions.data';
import { isSkillId } from './isSkillId';
import { clearSlot, getSkillLoadout, SLOT_COUNT } from './loadout';
import { findGrantedSkillSource } from './sources';
import type {
  EquippedItemsMap,
  SkillEligibilityResult,
  SkillPoolEntry,
  SkillSlotIndex,
  SkillSlotState,
  SkillSourceSlot,
} from './types';

const SOURCE_SLOT_LABEL: Readonly<Record<SkillSourceSlot, string>> = Object.freeze({
  weapon: 'Equipped Weapon',
  head: 'Equipped Headgear',
  chest: 'Equipped Rig Frame',
  gloves: 'Equipped Gloves',
  boots: 'Equipped Boots',
  lanyard: 'Equipped Lanyard',
  lens: 'Socketed Lens',
  cue: 'Socketed Cue Core',
});

/**
 * Pure eligibility evaluation for a skill against a given character level, active Chassis Profile,
 * and currently equipped items/sockets.
 */
export function resolveSkillEligibilityFromContext(
  skillId: string,
  ctx: {
    readonly characterLevel: number;
    readonly chassisProfileId: ChassisProfileId;
    readonly equipped: EquippedItemsMap;
  },
): SkillEligibilityResult {
  if (!isSkillId(skillId)) {
    return {
      eligible: false,
      source: 'locked',
      reason: `Unknown skill: ${skillId}`,
    };
  }
  const def = SKILL_DEFS[skillId];
  const itemGrant = findGrantedSkillSource(ctx.equipped, skillId);
  if (itemGrant) {
    const slotLabel = SOURCE_SLOT_LABEL[itemGrant.sourceSlot];
    const itemName = itemGrant.itemName?.trim() || slotLabel;
    return {
      eligible: true,
      source: 'item',
      itemName,
      sourceItemId: itemGrant.sourceItemId,
      sourceSlot: itemGrant.sourceSlot,
      sourceLabel: itemGrant.itemName ? `${slotLabel}: ${itemGrant.itemName}` : slotLabel,
    };
  }

  const profileDef = CHASSIS_PROFILES[ctx.chassisProfileId];
  const chassisGrants = CHASSIS_SKILL_UNLOCKS[ctx.chassisProfileId];
  const chassisGrant = chassisGrants.find((entry) => entry.skillId === skillId);
  if (chassisGrant) {
    const level = normalizeCharacterLevel(ctx.characterLevel);
    const shared = isStarterPairSkill(skillId);
    const sourceLabel = shared ? 'Every chassis' : `Chassis: ${profileDef.name}`;
    if (level >= chassisGrant.unlockLevel) {
      return {
        eligible: true,
        source: 'chassis',
        unlockLevel: chassisGrant.unlockLevel,
        sourceItemId: null,
        sourceSlot: null,
        sourceLabel,
        profileId: ctx.chassisProfileId,
      };
    }
    return {
      eligible: false,
      source: 'locked',
      unlockLevel: chassisGrant.unlockLevel,
      reason: `Requires Level ${chassisGrant.unlockLevel} (${shared ? 'every chassis' : profileDef.name})`,
      sourceItemId: null,
      sourceSlot: null,
      sourceLabel,
      profileId: ctx.chassisProfileId,
    };
  }

  return {
    eligible: false,
    source: 'locked',
    reason: `Requires equipped gear or socket granting ${def.name}`,
    sourceItemId: null,
    sourceSlot: null,
    sourceLabel: 'Item-Granted',
  };
}

/**
 * Pure simulation helper determining whether `skillId` is eligible to bind for `sim`
 * (either via the active Chassis Profile at the player's current level or via equipped gear/sockets).
 */
export function resolveSkillEligibility(sim: Sim, skillId: string): SkillEligibilityResult {
  const level = sim.world.get(Run)?.level ?? 1;
  const inv = sim.world.get(Inventory);
  const equipped = (inv?.equipped ?? {}) as unknown as EquippedItemsMap;
  const chassisProfileId = getActiveChassisProfile(sim);
  return resolveSkillEligibilityFromContext(skillId, {
    characterLevel: level,
    chassisProfileId,
    equipped,
  });
}

/** True for a slot bound from a chassis (no source item) that the active chassis does not offer. */
export function isForeignChassisSlot(sim: Sim, s: SkillSlotState): boolean {
  if (s.skillId === null || s.sourceItemId !== null || s.sourceSlot !== null) return false;
  const active = getActiveChassisProfile(sim);
  const offers = (id: ChassisProfileId) => CHASSIS_SKILL_UNLOCKS[id].some((g) => g.skillId === s.skillId);
  return !offers(active) && CHASSIS_PROFILE_IDS.some(offers);
}

/**
 * Empties every slot that holds a skill of another chassis, cancelling it if it is mid-cast. Skills
 * that equipped gear grants stay, also when they had been bound from the old chassis.
 */
export function dropForeignChassisSkills(sim: Sim): void {
  const loadout = getSkillLoadout(sim);
  const equipped = (sim.world.get(Inventory)?.equipped ?? {}) as unknown as EquippedItemsMap;
  for (let i = 0; i < SLOT_COUNT; i++) {
    const s = loadout.slots[i as SkillSlotIndex];
    if (!isForeignChassisSlot(sim, s) || s.skillId === null) continue;
    const grant = findGrantedSkillSource(equipped, s.skillId);
    if (grant) {
      s.sourceItemId = grant.sourceItemId;
      s.sourceSlot = grant.sourceSlot;
    } else {
      clearSlot(loadout, i as SkillSlotIndex);
    }
  }
}

/** Lists all defined active skills alongside their current eligibility for `sim`. */
export function listSkillPool(sim: Sim): SkillPoolEntry[] {
  const out: SkillPoolEntry[] = [];
  for (const id of Object.keys(SKILL_DEFS) as SkillId[]) {
    out.push({
      skillId: id,
      def: SKILL_DEFS[id],
      eligibility: resolveSkillEligibility(sim, id),
    });
  }
  return out;
}
