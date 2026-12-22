import { findOwned, type InventoryState, maxEligibleTierForLevel } from '../items';
import { executeOutpostRecipe, type OutpostServicesState } from './outpostServices';

/** Highest tier the furnace of Outpost II raises an item to; above it only an affix is rolled anew. */
const REFORGE_MAX_TIER = 3;

/** Whether reforging this item would give it a tier the character has not unlocked yet. */
function reforgeBreaksCeiling(inv: InventoryState, itemId: number, characterLevel: number): boolean {
  const item = findOwned(inv, itemId);
  return (
    item !== null && item.tier < REFORGE_MAX_TIER && item.tier + 1 > maxEligibleTierForLevel(characterLevel)
  );
}

/** Reforges at Outpost II. Refused, with nothing spent, when the result would be above the ceiling. */
export function reforgeAtFoundry(
  state: OutpostServicesState,
  inv: InventoryState,
  itemId: number,
  characterLevel: number,
): boolean {
  if (reforgeBreaksCeiling(inv, itemId, characterLevel)) return false;
  const request = { recipeId: 'foundry_smelt_reforge', itemId } as const;
  return executeOutpostRecipe(state, inv, 'hub_foundry', request, characterLevel).ok;
}
