/** Who may use a recipe now: standing, Friction and the rarity ceiling of the character's level. */
import { DYNAMIC_RARITY_TIERS, type Item, maxEligibleTierForLevel, type Tier } from '../items';
import { synthesizedGemTier } from './outpostServices/crafting/gemTier';
import type { OutpostRecipeId, StandingTier } from './outpostServices/ids';
import { OUTPOST_RECIPE_CATALOG } from './outpostServices/recipes.data';

/** Highest tier the furnace of Outpost II raises an item to; above it only an affix is rolled anew. */
const REFORGE_MAX_TIER = 3;
/** Highest tier the optics bench of Outpost III tunes a Lens or Cue to. */
export const TUNE_MAX_TIER = 5;

export interface CraftAccess {
  readonly standingTier: StandingTier;
  readonly friction: number;
  /** Level of the character. */
  readonly level: number;
}

export type CraftRefusal =
  | { readonly reason: 'standing_too_low'; readonly standing: StandingTier }
  | { readonly reason: 'friction_required'; readonly friction: number }
  | { readonly reason: 'level_too_low'; readonly tier: Tier; readonly level: number };

/** Tier the recipe makes, or null when it makes nothing rarer than it was given. */
function resultTier(id: OutpostRecipeId, standing: StandingTier, item?: Pick<Item, 'tier'>): Tier | null {
  switch (id) {
    case 'foundry_smelt_reforge':
      return item && item.tier < REFORGE_MAX_TIER ? ((item.tier + 1) as Tier) : null;
    case 'gallery_optics_tune':
      return item && item.tier < TUNE_MAX_TIER ? ((item.tier + 1) as Tier) : null;
    case 'gallery_synthesize_lens':
    case 'gallery_synthesize_cue':
      return synthesizedGemTier(standing);
    case 'bleach_frame_ascend':
      return 5;
    case 'collapse_paradox_imbue':
    case 'collapse_paradox_forge':
      return 6;
    default:
      return null;
  }
}

/** Why the recipe is closed to this character, or null when only the item and the price remain to check. */
export function craftRefusal(
  id: OutpostRecipeId,
  at: CraftAccess,
  item?: Pick<Item, 'tier'>,
): CraftRefusal | null {
  const recipe = OUTPOST_RECIPE_CATALOG[id];
  if (at.standingTier < recipe.minStandingTier)
    return { reason: 'standing_too_low', standing: recipe.minStandingTier };
  if (at.friction < recipe.minFriction) return { reason: 'friction_required', friction: recipe.minFriction };
  const tier = resultTier(id, at.standingTier, item);
  if (tier === null || tier <= maxEligibleTierForLevel(Math.max(1, at.level))) return null;
  return { reason: 'level_too_low', tier, level: DYNAMIC_RARITY_TIERS[tier].unlockLevel };
}
