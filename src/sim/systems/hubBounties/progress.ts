/** Counts progress and pays out finished bounties. */
import { addItem, generateItem, type InventoryState, type Item } from '../../items';
import { createRng, deriveSeed } from '../../rng';
import type { BountyObjectiveKind, HubBountiesState } from './types';

export interface BountyProgressResult {
  readonly state: HubBountiesState;
  readonly newlyCompletedIds: readonly string[];
}

/**
 * Advances progress on all active bounties matching `kind`.
 * Transitions bounties whose progress reaches `target` to `'completed'`.
 */
export function recordBountyProgress(
  state: HubBountiesState,
  kind: BountyObjectiveKind,
  amount = 1,
): BountyProgressResult {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { state, newlyCompletedIds: [] };
  }
  const delta = Math.floor(amount);
  if (delta <= 0) {
    return { state, newlyCompletedIds: [] };
  }

  let changed = false;
  const newlyCompletedIds: string[] = [];

  const nextBounties = state.bounties.map((bounty) => {
    if (bounty.kind !== kind || bounty.status !== 'active') {
      return bounty;
    }
    const nextProgress = Math.min(bounty.target, bounty.progress + delta);
    if (nextProgress === bounty.progress) {
      return bounty;
    }
    changed = true;
    const completed = nextProgress >= bounty.target;
    if (completed) {
      newlyCompletedIds.push(bounty.id);
    }
    return {
      ...bounty,
      progress: nextProgress,
      status: completed ? ('completed' as const) : ('active' as const),
    };
  });

  if (!changed) {
    return { state, newlyCompletedIds: [] };
  }

  return {
    state: { ...state, bounties: nextBounties },
    newlyCompletedIds,
  };
}

export interface ClaimBountyResult {
  readonly ok: boolean;
  readonly reason: 'claimed' | 'not_found' | 'not_completed' | 'already_claimed';
  readonly state: HubBountiesState;
  readonly scripAwarded: number;
  readonly item: Item | null;
  readonly itemAddedToBag: boolean;
}

/**
 * Claims a `'completed'` bounty's scrip and guaranteed Tier-appropriate gear reward into `inv`.
 * Mutates `inv` in place (per simulation Inventory convention) and returns an updated `HubBountiesState`.
 */
export function claimBountyReward(
  state: HubBountiesState,
  bountyId: string,
  inv: InventoryState,
): ClaimBountyResult {
  const index = state.bounties.findIndex((b) => b.id === bountyId);
  if (index < 0) {
    return {
      ok: false,
      reason: 'not_found',
      state,
      scripAwarded: 0,
      item: null,
      itemAddedToBag: false,
    };
  }
  const target = state.bounties[index];
  if (!target) {
    return {
      ok: false,
      reason: 'not_found',
      state,
      scripAwarded: 0,
      item: null,
      itemAddedToBag: false,
    };
  }
  if (target.status === 'active') {
    return {
      ok: false,
      reason: 'not_completed',
      state,
      scripAwarded: 0,
      item: null,
      itemAddedToBag: false,
    };
  }
  if (target.status === 'claimed') {
    return {
      ok: false,
      reason: 'already_claimed',
      state,
      scripAwarded: 0,
      item: null,
      itemAddedToBag: false,
    };
  }

  const rewardRng = createRng(deriveSeed(state.seed, `bounty-claim:${state.runCount}:${target.id}`));
  const item = generateItem(rewardRng, inv, {
    tier: target.rewardTier,
    level: target.rewardLevel,
    kind: target.rewardSlot,
  });

  inv.currencies.scrip += target.rewardScrip;
  const itemAddedToBag = addItem(inv, item);

  const nextBounties = state.bounties.map((b, i) => (i === index ? { ...b, status: 'claimed' as const } : b));

  return {
    ok: true,
    reason: 'claimed',
    state: { ...state, bounties: nextBounties },
    scripAwarded: target.rewardScrip,
    item,
    itemAddedToBag,
  };
}

export interface ClaimAllBountiesResult {
  readonly state: HubBountiesState;
  readonly claimedIds: readonly string[];
  readonly totalScripAwarded: number;
  readonly items: readonly Item[];
}

export function claimAllCompletedBounties(
  state: HubBountiesState,
  inv: InventoryState,
): ClaimAllBountiesResult {
  let current = state;
  const claimedIds: string[] = [];
  let totalScripAwarded = 0;
  const items: Item[] = [];

  for (const bounty of state.bounties) {
    if (bounty.status !== 'completed') continue;
    const res = claimBountyReward(current, bounty.id, inv);
    if (res.ok) {
      current = res.state;
      claimedIds.push(bounty.id);
      totalScripAwarded += res.scripAwarded;
      if (res.item) items.push(res.item);
    }
  }

  return { state: current, claimedIds, totalScripAwarded, items };
}
