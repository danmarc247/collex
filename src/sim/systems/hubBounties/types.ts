/** A bounty and the state of the board. */
import type { ItemSlot, Tier } from '../../items';
import type { Sector1WingIndex } from './wings.data';

export const BOUNTY_OBJECTIVE_KINDS = [
  'kill_enemies',
  'kill_rares',
  'clear_wings',
  'break_crates',
  'defeat_boss',
  'extract_scrip',
] as const;
export type BountyObjectiveKind = (typeof BOUNTY_OBJECTIVE_KINDS)[number];

export const BOUNTY_STATUSES = ['active', 'completed', 'claimed'] as const;
export type BountyStatus = (typeof BOUNTY_STATUSES)[number];

export interface ShiftBounty {
  readonly id: string;
  readonly kind: BountyObjectiveKind;
  readonly title: string;
  readonly description: string;
  readonly target: number;
  readonly progress: number;
  readonly status: BountyStatus;
  readonly rewardScrip: number;
  readonly rewardTier: Tier;
  readonly rewardSlot: ItemSlot;
  readonly rewardLevel: number;
}

export interface HubBountiesState {
  readonly seed: number;
  readonly runCount: number;
  readonly bounties: readonly ShiftBounty[];
  readonly highestUnlockedWing: Sector1WingIndex;
  readonly selectedDeployWing: Sector1WingIndex;
}
