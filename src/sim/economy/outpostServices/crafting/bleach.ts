import {
  changeableAffixes,
  findOwned,
  freezeReturns,
  grantTierRole,
  isItemLockedForCrafting,
  recomputeValue,
  rerollAffix,
} from '../../../items';
/** Outpost IV recipes: Redactions, affix scrub and the ascent to a Tier 5 frame. */

import { isCalibratableItem } from '../../outpost';
import { canAffordServiceCost, spendServiceCost } from '../currency';
import { OUTPOST_CRAFT_STANDING_GAIN } from '../ids';
import { DECLASSIFY_GAIN } from '../recipes.data';
import { awardOutpostStanding } from '../standing';
import {
  type CraftBench,
  craftRngFor,
  failCraft,
  fillAffixesToTier,
  type OutpostCraftResult,
  type RequestAt,
  rebuildGearStatsForTier,
} from './kit';

export function craftAtBleach(bench: CraftBench, req: RequestAt<'bleach'>): OutpostCraftResult {
  const { state, inv, hubId, progress, cost } = bench;
  switch (req.recipeId) {
    case 'bleach_mint_redaction': {
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      inv.currencies.redactions += 2;
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: null,
        currenciesGained: { scrip: 0, tape: 0, redactions: 2 },
        newStandingTier: st.newTier,
      };
    }

    case 'bleach_declassify_redaction': {
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      // Less than making a Redaction costs, and no standing: turning money in a circle earns nothing.
      inv.currencies.scrip += DECLASSIFY_GAIN.scrip;
      inv.currencies.tape += DECLASSIFY_GAIN.tape;
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: null,
        currenciesGained: DECLASSIFY_GAIN,
        newStandingTier: progress.standingTier,
      };
    }

    case 'bleach_affix_scrub': {
      const item = findOwned(inv, req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (!isCalibratableItem(item)) {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (!item.affixes[req.affixIndex]) {
        return failCraft(hubId, req.recipeId, 'invalid_affix_index', progress.standingTier);
      }
      if (!changeableAffixes(item).includes(req.affixIndex)) {
        return failCraft(hubId, req.recipeId, 'affix_fixed', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const rng = craftRngFor(state, hubId, req.recipeId, item.id * 31 + req.affixIndex);
      if (!rerollAffix(rng, item, req.affixIndex)) {
        return failCraft(hubId, req.recipeId, 'no_alternative', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'bleach_frame_ascend': {
      const item = findOwned(inv, req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (!isCalibratableItem(item)) {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (item.tier < 3 || item.tier >= 5) {
        return failCraft(hubId, req.recipeId, 'invalid_item_tier', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const rng = craftRngFor(state, hubId, req.recipeId, item.id);
      spendServiceCost(inv.currencies, cost);
      freezeReturns(item);
      item.tier = 5;
      rebuildGearStatsForTier(item, 5);
      fillAffixesToTier(rng, item, 5);
      grantTierRole(item);
      if (item.sockets === null) {
        item.sockets = { lens: null, cue: null };
      }
      recomputeValue(item);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }
  }
}
