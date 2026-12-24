/** Crafting at the outposts: checks shared by all recipes, then the recipe of the outpost. */

import type { InventoryState } from '../../items';
import type { OutpostCraftRequest } from '../../world/craftOrder';
import { craftAtBleach } from './crafting/bleach';
import { craftAtCollapse } from './crafting/collapse';
import { craftAtFoundry } from './crafting/foundry';
import { craftAtGallery } from './crafting/gallery';
import { type CraftBench, failCraft, type OutpostCraftResult } from './crafting/kit';
import type { OutpostServiceHubId } from './ids';
import { OUTPOST_RECIPE_CATALOG } from './recipes.data';
import type { OutpostServicesState } from './schemas';
import { isOutpostUnlocked } from './standing';

/**
 * Executes a deterministic crafting bench recipe at Outposts II–V, validating hub unlocks,
 * standing tier, friction gates, locked items, bag capacity, and currency balances.
 */
export function executeOutpostRecipe(
  state: OutpostServicesState,
  inv: InventoryState,
  hubId: OutpostServiceHubId,
  req: OutpostCraftRequest,
  sectorLevel = 1,
): OutpostCraftResult {
  const spec = OUTPOST_RECIPE_CATALOG[req.recipeId];
  const progress = state.hubs[hubId];
  if (!isOutpostUnlocked(state, hubId)) {
    return failCraft(hubId, req.recipeId, 'outpost_locked', progress.standingTier);
  }
  if (spec.hubId !== hubId) {
    return failCraft(hubId, req.recipeId, 'wrong_outpost', progress.standingTier);
  }
  if (progress.standingTier < spec.minStandingTier) {
    return failCraft(hubId, req.recipeId, 'standing_too_low', progress.standingTier);
  }

  const reqFriction = 'friction' in req ? Math.max(0, Math.min(100, req.friction)) : 0;
  if (spec.minFriction > 0 && reqFriction < spec.minFriction) {
    return failCraft(hubId, req.recipeId, 'friction_required', progress.standingTier);
  }

  const bench: CraftBench = {
    state,
    inv,
    hubId,
    progress,
    cost: spec.baseCost,
    reqFriction,
    sectorLevel,
  };

  switch (req.recipeId) {
    case 'foundry_smelt_gear':
    case 'foundry_scrip_to_tape':
    case 'foundry_smelt_reforge':
      return craftAtFoundry(bench, req);
    case 'gallery_synthesize_lens':
    case 'gallery_synthesize_cue':
    case 'gallery_socket_assemble':
    case 'gallery_socket_extract':
    case 'gallery_optics_tune':
      return craftAtGallery(bench, req);
    case 'bleach_mint_redaction':
    case 'bleach_declassify_redaction':
    case 'bleach_affix_scrub':
    case 'bleach_frame_ascend':
      return craftAtBleach(bench, req);
    case 'collapse_paradox_imbue':
    case 'collapse_paradox_forge':
    case 'collapse_paradox_reforge':
      return craftAtCollapse(bench, req);
  }
}
