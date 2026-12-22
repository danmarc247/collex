import {
  DYNAMIC_RARITY_TIERS,
  findOwned,
  type InventoryState,
  type Item,
  maxEligibleTierForLevel,
  type Tier,
} from '../items';
import { executeOutpostRecipe, type OutpostServicesState } from './outpostServices';

/** Highest tier the furnace of Outpost II raises an item to; above it only an affix is rolled anew. */
const REFORGE_MAX_TIER = 3;

/** Level from which this item may be reforged, or null when the character may do it now. */
export function reforgeUnlockLevel(item: Pick<Item, 'tier'>, characterLevel: number): number | null {
  if (item.tier >= REFORGE_MAX_TIER) return null;
  const result = (item.tier + 1) as Tier;
  return result > maxEligibleTierForLevel(characterLevel) ? DYNAMIC_RARITY_TIERS[result].unlockLevel : null;
}

/** Reforges at Outpost II. Refused, with nothing spent, when the result would be above the ceiling. */
export function reforgeAtFoundry(
  state: OutpostServicesState,
  inv: InventoryState,
  itemId: number,
  characterLevel: number,
): boolean {
  const item = findOwned(inv, itemId);
  if (item && reforgeUnlockLevel(item, characterLevel) !== null) return false;
  const request = { recipeId: 'foundry_smelt_reforge', itemId } as const;
  return executeOutpostRecipe(state, inv, 'hub_foundry', request, characterLevel).ok;
}
