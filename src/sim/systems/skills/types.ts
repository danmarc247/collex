import type { SkillId } from '../../core';
import type { Item, ItemSlot, Stats } from '../../items';
import type { PaintId } from '../../world/events';
import type { ChassisProfileId } from '../chassisProfiles';

export type SkillPhase = 'idle' | 'windup' | 'active' | 'recovery';
export type SkillSlotIndex = 0 | 1 | 2 | 3;
export type SkillSourceSlot = ItemSlot | 'lens' | 'cue';
/** Kinds that act later or for a while, see lasting.ts. They need `lastsSteps`. */
export type LastingDelivery = 'strike' | 'reflect' | 'zone' | 'buff';
export type SkillDelivery = 'radial' | 'cone' | 'line' | 'dash' | LastingDelivery;

export interface SkillDef {
  id: SkillId;
  name: string;
  description: string;
  energyCost: number;
  cooldownSteps: number;
  maxCharges: number;
  windupSteps: number;
  activeSteps: number;
  recoverySteps: number;
  dodgeCancelable: boolean;
  channeled: boolean;
  delivery: SkillDelivery;
  range: number;
  arc: number;
  damageMult: number;
  stagger: number;
  knockback: number;
  paint: PaintId;
  /** Interval in steps between repeated hits on channeled skills. */
  tickIntervalSteps?: number;
  /** Forward movement speed in m/s during dash delivery. */
  dashSpeed?: number;
  /** Invulnerability steps granted when the active phase begins. */
  iframes?: number;
  /** Energy refunded per enemy hit. */
  energyOnHit?: number;
  /** Reverse radial displacement toward the caster. */
  pull?: boolean;
  /** Rotate the cone once over its active phase, striking each target once. */
  orbit?: boolean;
  /** Steps until a delayed strike lands, or for which a guard, zone or buff lasts. */
  lastsSteps?: number;
  /** Only this many first pulses of a zone build up its ailment on the same target. */
  ailmentPulses?: number;
  /** Radius of the area at the aim point; `range` is then how far away it may lie. */
  radius?: number;
  /** Stats a buff adds while it lasts. */
  boost?: Readonly<Stats>;
}

export interface SkillSlotState {
  skillId: SkillId | null;
  sourceItemId: number | null;
  sourceSlot: SkillSourceSlot | null;
  charges: number;
  maxCharges: number;
  cooldownSteps: number;
  rechargeSteps: number;
  phase: SkillPhase;
  phaseSteps: number;
  channeling: boolean;
}

export interface SkillCooldownRecord {
  charges: number;
  maxCharges: number;
  cooldownSteps: number;
  rechargeSteps: number;
}

export interface SkillLoadoutState {
  /** One short-lived cast input. Never committed to a save. */
  pending?: { slot: SkillSlotIndex; id: SkillId; left: number; aimX?: number; aimZ?: number };
  slots: [SkillSlotState, SkillSlotState, SkillSlotState, SkillSlotState];
  /** Per-SkillId cooldown and charge state preserved across unbinds and gear swaps. */
  cooldowns?: Partial<Record<SkillId, SkillCooldownRecord>>;
  /** Index 0..3 of the currently executing slot, or -1 when idle. */
  activeSlot: number;
  /** Fixed world-plane angle locked at skill cast start. */
  castAngle: number;
  /** Distance from the player to the aim point at cast start; unset without an aim point. */
  castDistance?: number;
  /** Enemy entity ids already damaged in the current cast or channel tick. */
  hitEntities: number[];
}

export interface SkillGrantingItem {
  id: number;
  name?: string;
  reserveAction?: boolean;
  grantedSkills?: readonly SkillId[];
  skillChange?: Item['skillChange'];
  sockets?: {
    lens: SkillGrantingItem | null;
    cue: SkillGrantingItem | null;
  } | null;
}

export type EquippedItemsMap = Partial<Record<ItemSlot, SkillGrantingItem | null>>;

export type SkillLoadoutSaveSlots = [string | null, string | null, string | null, string | null];

export interface SkillEligibilityResult {
  readonly eligible: boolean;
  readonly source: 'chassis' | 'item' | 'locked';
  readonly reason?: string;
  readonly unlockLevel?: number;
  readonly itemName?: string;
  readonly sourceItemId?: number | null;
  readonly sourceSlot?: SkillSourceSlot | null;
  readonly sourceLabel?: string;
  readonly profileId?: ChassisProfileId;
}

export interface SkillPoolEntry {
  readonly skillId: SkillId;
  readonly def: SkillDef;
  readonly eligibility: SkillEligibilityResult;
}

export interface SkillActions {
  skill1?: boolean;
  skill2?: boolean;
  skill3?: boolean;
  skill4?: boolean;
  aimX?: number;
  aimZ?: number;
  dodge?: boolean;
}

export type SkillEvent =
  | {
      type: 'skillCast';
      slot: SkillSlotIndex;
      skillId: SkillId;
      x: number;
      z: number;
      angle: number;
      energySpent: number;
      chargesLeft: number;
    }
  | {
      type: 'skillHit';
      slot: SkillSlotIndex;
      skillId: SkillId;
      target: number;
      x: number;
      z: number;
      amount: number;
      crit: boolean;
      killed: boolean;
    }
  | {
      type: 'skillReady';
      slot: SkillSlotIndex;
      skillId: SkillId;
      charges: number;
      maxCharges: number;
    };
