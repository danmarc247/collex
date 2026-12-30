/** Crafting at the outposts: request, result and the helpers every outpost uses. */

import { createRng, deriveSeed, type Rng } from '../../../core';
import {
  affixPool,
  BASE_BY_ID,
  ensureGearAction,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  levelScale,
  normalRange,
  scaledBaseStats,
  type Tier,
} from '../../../items';
import type { OutpostCraftRequest } from '../../../world/craftOrder';
import type { CurrencyCost, OutpostRecipeId, OutpostServiceHubId, StandingTier } from '../ids';
import type { OutpostHubProgress, OutpostServicesState } from '../schemas';

export type OutpostCraftFailureReason =
  | 'outpost_locked'
  | 'wrong_outpost'
  | 'standing_too_low'
  | 'friction_required'
  | 'item_not_found'
  | 'item_locked'
  | 'invalid_item_kind'
  | 'invalid_item_tier'
  | 'invalid_affix_index'
  | 'affix_fixed'
  | 'no_alternative'
  | 'inventory_full'
  | 'insufficient_currencies'
  | 'socket_failed';

export interface OutpostCraftResult {
  readonly ok: boolean;
  readonly reason?: OutpostCraftFailureReason;
  readonly hubId: OutpostServiceHubId;
  readonly recipeId: OutpostRecipeId;
  readonly costSpent: CurrencyCost;
  readonly item: Item | null;
  readonly currenciesGained: CurrencyCost;
  readonly newStandingTier: StandingTier;
}

/** What the shared checks hand to the recipe of an outpost. */
export interface CraftBench {
  readonly state: OutpostServicesState;
  readonly inv: InventoryState;
  readonly hubId: OutpostServiceHubId;
  readonly progress: OutpostHubProgress;
  readonly cost: CurrencyCost;
  /** Friction of the request, limited to 0 to 100. */
  readonly reqFriction: number;
  readonly sectorLevel: number;
}

/** The requests whose recipe ids start with the name of an outpost. */
export type RequestAt<Outpost extends string> = Extract<
  OutpostCraftRequest,
  { readonly recipeId: `${Outpost}_${string}` }
>;

export function failCraft(
  hubId: OutpostServiceHubId,
  recipeId: OutpostRecipeId,
  reason: OutpostCraftFailureReason,
  standingTier: StandingTier,
): OutpostCraftResult {
  return {
    ok: false,
    reason,
    hubId,
    recipeId,
    costSpent: { scrip: 0, tape: 0, redactions: 0 },
    item: null,
    currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
    newStandingTier: standingTier,
  };
}

export function craftRngFor(
  state: OutpostServicesState,
  hubId: OutpostServiceHubId,
  recipeId: OutpostRecipeId,
  salt: number,
): Rng {
  const count = state.hubs[hubId].craftsCompleted;
  return createRng(deriveSeed(state.seed, `outpost_craft:${hubId}:${recipeId}:n${count}:s${salt}`));
}

export function fillAffixesToTier(rng: Rng, item: Item, targetTier: Tier): void {
  if (!(ITEM_SLOTS as readonly string[]).includes(item.kind)) return;
  const slot = item.kind as ItemSlot;
  const targetCount = normalRange(targetTier, item.level)[0] - Number(!!item.overclock && targetTier < 5);
  if (targetTier === 5) {
    item.affixes = item.affixes.slice(0, targetCount);
    item.effects = [];
    delete item.overclock;
    delete item.workshop;
    delete item.reserveAction;
  }
  const taken = new Set(item.affixes.map((a) => a.id));
  const pool = affixPool(slot, item.weaponClass, targetTier).filter((d) => !taken.has(d.id));
  while (item.affixes.length < targetCount && pool.length > 0) {
    const picked = rng.pick(pool);
    pool.splice(pool.indexOf(picked), 1);
    const scale = levelScale(item.level, picked.perLevel);
    const val = Math.max(1, Math.round(rng.range(picked.min, picked.max) * scale));
    item.affixes.push({ id: picked.id, stat: picked.stat, value: val, paradox: false });
  }
}

export function rebuildGearStatsForTier(item: Item, targetTier: Tier): void {
  const baseDef = BASE_BY_ID.get(item.base);
  if (!baseDef) return;
  ensureGearAction(item, baseDef);
  item.stats = scaledBaseStats(baseDef, item.level, targetTier);
}
