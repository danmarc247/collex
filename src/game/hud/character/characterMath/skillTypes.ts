/** Shapes of items that grant skills and of the 1-2-3-4 skill preview. */

import type { Item, ItemSlot, Stats } from '../../../../sim/items';
import type { ResistStatKey } from '../../../../sim/systems/ailments';
import type { SkillGrantingItem, SkillSlotIndex, SkillSourceSlot } from '../../../../sim/systems/skills';

export type CombatStatsInput = Stats & Partial<Record<ResistStatKey, number>>;

export interface GrantedSkillBadge {
  readonly slot: 1 | 2 | 3 | 4;
  readonly id: string;
  readonly name: string;
  readonly tag: string;
  readonly summary: string;
}

export type SkillEquipItemLike = (Item | SkillGrantingItem) & {
  readonly name?: string;
  readonly stats?: CombatStatsInput;
  readonly affixes?: readonly { readonly id: string; readonly stat: string; readonly value: number }[];
  readonly grantedSkill?: GrantedSkillBadge | null;
  readonly grantedSkills?: readonly string[];
  readonly sockets?: {
    readonly lens?:
      | ((Item | SkillGrantingItem) & {
          readonly name?: string;
          readonly stats?: CombatStatsInput;
          readonly grantedSkill?: GrantedSkillBadge | null;
          readonly grantedSkills?: readonly string[];
        })
      | null;
    readonly cue?:
      | ((Item | SkillGrantingItem) & {
          readonly name?: string;
          readonly stats?: CombatStatsInput;
          readonly grantedSkill?: GrantedSkillBadge | null;
          readonly grantedSkills?: readonly string[];
        })
      | null;
  } | null;
};

export type EquippedOrSkillMap = Partial<Record<ItemSlot, SkillEquipItemLike | null>>;

export interface GrantedSkillPreviewSlot {
  readonly slot: 1 | 2 | 3 | 4;
  readonly slotIndex: SkillSlotIndex;
  readonly empty: boolean;
  readonly skillId: string | null;
  readonly name: string;
  readonly description: string;
  readonly tag: string;
  readonly sourceItemId: number | null;
  readonly sourceItemName: string | null;
  readonly sourceSlot: SkillSourceSlot | null;
  readonly energyCost: number;
  readonly cooldownSteps: number;
  readonly baseCooldownSteps: number;
  readonly cooldownSec: number;
  readonly charges: number;
  readonly maxCharges: number;
  readonly damageMult: number;
  readonly estimatedDamage: number;
  readonly dodgeCancelable: boolean;
  readonly channeled: boolean;
  readonly formula: string;
}

export type GrantedSkillPreviewTuple = readonly [
  GrantedSkillPreviewSlot,
  GrantedSkillPreviewSlot,
  GrantedSkillPreviewSlot,
  GrantedSkillPreviewSlot,
];
