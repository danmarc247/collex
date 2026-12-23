/** Shared slot and eligibility data for the action dock and loadout panel. */
import type { ItemSlot } from '../../sim/items';
import type { ChassisProfileId } from '../../sim/systems/chassisProfiles';
import type {
  SkillEligibilityResult,
  SkillId,
  SkillLoadoutState,
  SkillPhase,
  SkillSlotState,
  SkillSourceSlot,
} from '../../sim/systems/skills';

export interface SkillBarEquippedItemRef {
  readonly id: number;
  readonly name?: string;
  readonly sockets?: {
    readonly lens?: { readonly id: number; readonly name?: string } | null;
    readonly cue?: { readonly id: number; readonly name?: string } | null;
  } | null;
}

export interface SkillBarSlotInput {
  readonly skillId: SkillId | null;
  readonly name?: string;
  readonly code?: string;
  readonly sourceItemId?: number | null;
  readonly sourceItemName?: string | null;
  readonly sourceSlot?: SkillSourceSlot | null;
  readonly charges?: number;
  readonly maxCharges?: number;
  readonly cooldownSteps?: number;
  readonly rechargeSteps?: number;
  readonly cooldownPct?: number;
  readonly energyCost?: number;
  readonly ready?: boolean;
  readonly phase?: SkillPhase;
  readonly activePhase?: SkillPhase;
  readonly channeling?: boolean;
}

export type SkillBarSlotSource = SkillBarSlotInput | SkillSlotState;

export interface SkillBarViewModel {
  readonly chassisProfileId?: ChassisProfileId;
  readonly eligibilityBySkillId?: Readonly<Record<string, SkillEligibilityResult>>;
  readonly slots: readonly (SkillBarSlotSource | null | undefined)[];
  readonly energy?: number;
  readonly activeSlot?: number;
  readonly itemNames?: Readonly<Record<number, string>> | ReadonlyMap<number, string>;
  readonly equipped?: Partial<Record<ItemSlot, SkillBarEquippedItemRef | null>>;
}

export type SkillBarInput = SkillBarViewModel | SkillLoadoutState | null | undefined;
