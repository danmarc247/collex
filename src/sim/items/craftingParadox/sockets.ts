/** Putting gems into sockets and taking them out: cost, locks and result. */

import { exchangeSocketGem, findOwned } from '../inventory';
import { recomputeValue } from '../stats';
import { clampLevel } from '../tuning';
import { type Currencies, INVENTORY_CAPACITY, type InventoryState, type Item } from '../types';
import type { SocketSlotKind } from './constants';
import { isGearSlot } from './numbers';
import type { SocketCost } from './schemas';
import { resolveFramePairSynergy } from './synergies';
import type { SocketPairSynergy } from './synergies.data';

export type SocketActionFailureReason =
  | 'frame_not_found'
  | 'no_sockets'
  | 'frame_locked'
  | 'gem_not_found'
  | 'invalid_gem'
  | 'gem_locked'
  | 'socket_occupied'
  | 'existing_gem_locked'
  | 'socket_empty'
  | 'inventory_full'
  | 'insufficient_currencies';

export interface SocketInsertOptions {
  /** Whether an already-occupied socket can be swapped with the new gem (default: `true`). */
  readonly allowReplace?: boolean;
  /** Whether to require and deduct currencies (default: `true`). */
  readonly payCost?: boolean;
}

export interface SocketExtractOptions {
  /** Whether to require and deduct currencies (default: `true`). */
  readonly payCost?: boolean;
}

export type SocketInsertResult =
  | {
      readonly ok: true;
      readonly frame: Item;
      readonly insertedGem: Item;
      readonly displacedGem: Item | null;
      readonly cost: SocketCost;
      readonly synergy: SocketPairSynergy | null;
    }
  | {
      readonly ok: false;
      readonly reason: SocketActionFailureReason;
      readonly cost: SocketCost | null;
    };

export type SocketExtractResult =
  | {
      readonly ok: true;
      readonly frame: Item;
      readonly extractedGem: Item;
      readonly cost: SocketCost;
      readonly synergy: SocketPairSynergy | null;
    }
  | {
      readonly ok: false;
      readonly reason: SocketActionFailureReason;
      readonly cost: SocketCost | null;
    };

/** Returns true if an item is a gear piece capable of holding Lens/Cue sockets (Tier 5–6 Rig Frame). */
export function hasSocketSupport(item: Pick<Item, 'kind' | 'tier' | 'sockets'> | null | undefined): boolean {
  return Boolean(item && isGearSlot(item.kind) && item.sockets !== null);
}

/** Returns true if an item is protected by the player lock flag (`locked: true`). */
export function isItemLockedForCrafting(item: Pick<Item, 'locked'> | null | undefined): boolean {
  return item?.locked === true;
}

/** Deterministic currency cost for inserting (or replacing) a Lens/Cue gem into a Rig Frame. */
export function calculateSocketInsertCost(
  frame: Pick<Item, 'tier' | 'level' | 'sockets'>,
  gem: Pick<Item, 'kind' | 'tier' | 'level'>,
): SocketCost {
  const lv = clampLevel(frame.level);
  const gemLv = clampLevel(gem.level);
  const tierMult = frame.tier >= 6 ? 1.5 : 1;
  const replacing = (gem.kind === 'lens' || gem.kind === 'cue') && frame.sockets?.[gem.kind] != null ? 15 : 0;
  return {
    scrip: Math.max(1, Math.round((20 + lv * 4 + gem.tier * 8 + replacing) * tierMult)),
    tape: Math.max(1, Math.floor(2 + frame.tier + Math.floor(gemLv / 5))),
    redactions: 0,
  };
}

/** Deterministic currency cost for extracting a socketed Lens/Cue gem back into the inventory. */
export function calculateSocketExtractCost(
  frame: Pick<Item, 'tier' | 'level'>,
  gem: Pick<Item, 'kind' | 'tier' | 'level'>,
): SocketCost {
  const lv = clampLevel(frame.level);
  const gemLv = clampLevel(gem.level);
  const tierMult = frame.tier >= 6 ? 1.5 : 1;
  return {
    scrip: Math.max(1, Math.round((30 + lv * 6 + gemLv * 3 + gem.tier * 10) * tierMult)),
    tape: Math.max(1, Math.floor(3 + frame.tier + Math.floor(gemLv / 4))),
    redactions: 0,
  };
}

export function canAffordSocketCost(currencies: Readonly<Currencies>, cost: Readonly<SocketCost>): boolean {
  return (
    currencies.scrip >= cost.scrip && currencies.tape >= cost.tape && currencies.redactions >= cost.redactions
  );
}

function spendSocketCost(currencies: Currencies, cost: Readonly<SocketCost>): void {
  currencies.scrip -= cost.scrip;
  currencies.tape -= cost.tape;
  currencies.redactions -= cost.redactions;
}

/**
 * Deterministically inserts a Lens Gem or Cue Core from `inv.items` into a Rig Frame (`items` or `equipped`).
 * Enforces locked-item protection on the frame, the incoming gem, and any existing gem being displaced,
 * calculates and deducts crafting costs atomically, and resolves resulting pair synergies.
 */
export function insertSocketGem(
  inv: InventoryState,
  frameId: number,
  gemId: number,
  opts: SocketInsertOptions = {},
): SocketInsertResult {
  const frame = findOwned(inv, frameId);
  if (!frame) return { ok: false, reason: 'frame_not_found', cost: null };
  if (!isGearSlot(frame.kind) || frame.sockets === null) {
    return { ok: false, reason: 'no_sockets', cost: null };
  }
  if (isItemLockedForCrafting(frame)) {
    return { ok: false, reason: 'frame_locked', cost: null };
  }

  const gem = inv.items.find((it) => it.id === gemId);
  if (!gem) return { ok: false, reason: 'gem_not_found', cost: null };
  if (gem.kind !== 'lens' && gem.kind !== 'cue') {
    return { ok: false, reason: 'invalid_gem', cost: null };
  }
  if (isItemLockedForCrafting(gem)) {
    return { ok: false, reason: 'gem_locked', cost: null };
  }

  const existing = frame.sockets[gem.kind];
  if (existing) {
    if (opts.allowReplace === false) {
      return { ok: false, reason: 'socket_occupied', cost: null };
    }
    if (isItemLockedForCrafting(existing)) {
      return { ok: false, reason: 'existing_gem_locked', cost: null };
    }
  }

  const cost = calculateSocketInsertCost(frame, gem);
  if (opts.payCost !== false && !canAffordSocketCost(inv.currencies, cost)) {
    return { ok: false, reason: 'insufficient_currencies', cost };
  }

  if (!exchangeSocketGem(inv, frame.sockets, gem.kind, gem)) {
    return { ok: false, reason: 'inventory_full', cost: null };
  }
  if (opts.payCost !== false) {
    spendSocketCost(inv.currencies, cost);
  }
  recomputeValue(frame);

  return {
    ok: true,
    frame,
    insertedGem: gem,
    displacedGem: existing,
    cost,
    synergy: resolveFramePairSynergy(frame),
  };
}

/**
 * Deterministically extracts a socketed Lens Gem or Cue Core from a Rig Frame back into `inv.items`.
 * Enforces locked-item protection on both the frame and socketed gem, bag capacity, and crafting cost.
 */
export function extractSocketGem(
  inv: InventoryState,
  frameId: number,
  slotKind: SocketSlotKind,
  opts: SocketExtractOptions = {},
): SocketExtractResult {
  const frame = findOwned(inv, frameId);
  if (!frame) return { ok: false, reason: 'frame_not_found', cost: null };
  if (!isGearSlot(frame.kind) || frame.sockets === null) {
    return { ok: false, reason: 'no_sockets', cost: null };
  }
  if (isItemLockedForCrafting(frame)) {
    return { ok: false, reason: 'frame_locked', cost: null };
  }

  const gem = frame.sockets[slotKind];
  if (!gem) return { ok: false, reason: 'socket_empty', cost: null };
  if (isItemLockedForCrafting(gem)) {
    return { ok: false, reason: 'gem_locked', cost: null };
  }
  if (inv.items.length >= INVENTORY_CAPACITY) {
    return { ok: false, reason: 'inventory_full', cost: null };
  }

  const cost = calculateSocketExtractCost(frame, gem);
  if (opts.payCost !== false && !canAffordSocketCost(inv.currencies, cost)) {
    return { ok: false, reason: 'insufficient_currencies', cost };
  }

  if (!exchangeSocketGem(inv, frame.sockets, slotKind, null)) {
    return { ok: false, reason: 'inventory_full', cost: null };
  }
  if (opts.payCost !== false) {
    spendSocketCost(inv.currencies, cost);
  }
  recomputeValue(frame);

  return {
    ok: true,
    frame,
    extractedGem: gem,
    cost,
    synergy: resolveFramePairSynergy(frame),
  };
}
