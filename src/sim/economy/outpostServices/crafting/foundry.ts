import {
  changeableAffixes,
  findOwned,
  freezeReturns,
  grantTierRole,
  isItemLockedForCrafting,
  isItemOrSocketLocked,
  recomputeValue,
  removeItem,
  rerollAffix,
  type Tier,
} from '../../../items';
/** Outpost II recipes: smelting gear, Scrip to Tape and the smelt reforge. */

import { rounded } from '../../../core';
import { isCalibratableItem, outpostItemEconomy } from '../../outpost';
import { CALIBRATION_TIER_SPECS } from '../calibration.data';
import { canAffordServiceCost, spendServiceCost } from '../currency';
import { OUTPOST_CRAFT_STANDING_GAIN } from '../ids';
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

export function craftAtFoundry(bench: CraftBench, req: RequestAt<'foundry'>): OutpostCraftResult {
  const { state, inv, hubId, progress, cost } = bench;
  switch (req.recipeId) {
    case 'foundry_smelt_gear': {
      const item = inv.items.find((it) => it.id === req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item) || isItemOrSocketLocked(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      removeItem(inv, item.id);
      const econ = outpostItemEconomy(item);
      const tapeGain = item.kind === 'prop' ? 2 : Math.min(item.resale?.tape ?? Infinity, econ.scrapTape + 2);
      const scripGain =
        item.kind === 'prop'
          ? 0
          : Math.min(item.resale?.scrip ?? Infinity, Math.max(5, rounded(econ.sellScrip * 0.35)));
      inv.currencies.tape += tapeGain;
      inv.currencies.scrip += scripGain;
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item,
        currenciesGained: { scrip: scripGain, tape: tapeGain, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'foundry_scrip_to_tape': {
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      inv.currencies.tape += 6;
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: null,
        currenciesGained: { scrip: 0, tape: 6, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'foundry_smelt_reforge': {
      const item = findOwned(inv, req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (!isCalibratableItem(item)) {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const rng = craftRngFor(state, hubId, req.recipeId, item.id);
      const foundryCap = CALIBRATION_TIER_SPECS[1].maxPip;
      // From Rare on the furnace rolls the first affix a bench may change.
      const affix = changeableAffixes(item)[0];
      if (item.tier >= 3 && item.calibration >= foundryCap) {
        const prevResale = item.resale;
        freezeReturns(item);
        if (affix === undefined || !rerollAffix(rng, item, affix)) {
          if (prevResale === undefined) delete item.resale;
          else item.resale = prevResale;
          return failCraft(hubId, req.recipeId, 'no_alternative', progress.standingTier);
        }
        spendServiceCost(inv.currencies, cost);
      } else {
        spendServiceCost(inv.currencies, cost);
        freezeReturns(item);
        if (item.tier < 3) {
          const nextTier = (item.tier + 1) as Tier;
          item.tier = nextTier;
          rebuildGearStatsForTier(item, nextTier);
          fillAffixesToTier(rng, item, nextTier);
          grantTierRole(item);
        } else if (affix !== undefined) {
          rerollAffix(rng, item, affix);
        }
        if (item.calibration < foundryCap) {
          item.calibration += 1;
        }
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
