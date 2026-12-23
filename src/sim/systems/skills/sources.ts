import { ITEM_SLOTS } from '../../items';
import type { SkillId } from '../skillIds';
import { isSkillId } from './definitions';
import type { EquippedItemsMap, SkillSourceSlot } from './types';

interface GrantedSkillEntry {
  skillId: SkillId;
  sourceItemId: number;
  sourceSlot: SkillSourceSlot;
  itemName?: string;
}

export function collectGrantedSkills(equipped: EquippedItemsMap): GrantedSkillEntry[] {
  const out: GrantedSkillEntry[] = [];
  for (const itemSlot of ITEM_SLOTS) {
    const item = equipped[itemSlot];
    if (!item) continue;
    for (const skillId of item.grantedSkills ?? []) {
      if (isSkillId(skillId)) {
        out.push({ skillId, sourceItemId: item.id, sourceSlot: itemSlot, itemName: item.name });
      }
    }
    if (item.sockets) {
      if (item.sockets.lens) {
        for (const skillId of item.sockets.lens.grantedSkills ?? []) {
          if (isSkillId(skillId)) {
            out.push({
              skillId,
              sourceItemId: item.sockets.lens.id,
              sourceSlot: 'lens',
              itemName: item.sockets.lens.name,
            });
          }
        }
      }
      if (item.sockets.cue) {
        for (const skillId of item.sockets.cue.grantedSkills ?? []) {
          if (isSkillId(skillId)) {
            out.push({
              skillId,
              sourceItemId: item.sockets.cue.id,
              sourceSlot: 'cue',
              itemName: item.sockets.cue.name,
            });
          }
        }
      }
    }
  }
  return out;
}

/** Finds the equipped item or socket source currently granting `skillId`, if any. */
export function findGrantedSkillSource(
  equipped: EquippedItemsMap,
  skillId: SkillId,
): { sourceItemId: number; sourceSlot: SkillSourceSlot; itemName?: string } | null {
  for (const g of collectGrantedSkills(equipped)) {
    if (g.skillId === skillId) {
      return { sourceItemId: g.sourceItemId, sourceSlot: g.sourceSlot, itemName: g.itemName };
    }
  }
  return null;
}
