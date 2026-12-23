/** Crafting at the outposts: request, result and the helpers every outpost uses. */

import {
  AFFIX_COUNT,
  affixPool,
  BASE_BY_ID,
  type InventoryState,
  ITEM_SLOTS,
  type Item,
  type ItemSlot,
  levelScale,
  scaledBaseStats,
  type Tier,
  type WeaponClass,
} from '../../../items';
import type { SocketSlotKind } from '../../../items/craftingParadox';
import { ensureGearAction } from '../../../items/generate';
import { createRng, deriveSeed, type Rng } from '../../../rng';
import type { CurrencyCost, OutpostRecipeId, OutpostServiceHubId, StandingTier } from '../ids';
import type { OutpostHubProgress, OutpostServicesState } from '../schemas';

export type OutpostCraftRequest =
  | { readonly recipeId: 'foundry_smelt_gear'; readonly itemId: number }
  | { readonly recipeId: 'foundry_scrip_to_tape' }
  | { readonly recipeId: 'foundry_smelt_reforge'; readonly itemId: number }
  | { readonly recipeId: 'gallery_synthesize_lens'; readonly level?: number; readonly gemBaseId?: string }
  | { readonly recipeId: 'gallery_synthesize_cue'; readonly level?: number; readonly gemBaseId?: string }
  | { readonly recipeId: 'gallery_socket_assemble'; readonly frameId: number; readonly gemId: number }
  | {
      readonly recipeId: 'gallery_socket_extract';
      readonly frameId: number;
      readonly slotKind: SocketSlotKind;
    }
  | { readonly recipeId: 'gallery_optics_tune'; readonly gemId: number }
  | { readonly recipeId: 'bleach_mint_redaction' }
  | { readonly recipeId: 'bleach_declassify_redaction' }
  | { readonly recipeId: 'bleach_affix_scrub'; readonly itemId: number; readonly affixIndex: number }
  | { readonly recipeId: 'bleach_frame_ascend'; readonly itemId: number }
  | {
      readonly recipeId: 'collapse_paradox_imbue';
      readonly itemId: number;
      readonly friction: number;
    }
  | {
      readonly recipeId: 'collapse_paradox_forge';
      readonly level: number;
      readonly friction: number;
      readonly kind?: ItemSlot;
      readonly weaponClass?: WeaponClass;
    }
  | {
      readonly recipeId: 'collapse_paradox_reforge';
      readonly itemId: number;
      readonly friction: number;
    };

/** What the simulation decides itself, never the one who orders. */
type DecidedBySim = 'level' | 'friction' | 'gemBaseId' | 'kind' | 'weaponClass';
type WithoutDecided<Request> = Request extends unknown ? Omit<Request, DecidedBySim> : never;

/** A recipe as the player orders it. */
export type OutpostCraftOrder = WithoutDecided<OutpostCraftRequest>;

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
  const targetCount = AFFIX_COUNT[targetTier][0];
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
