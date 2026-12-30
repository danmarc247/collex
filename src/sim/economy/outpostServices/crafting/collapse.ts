import {
  addItem,
  clampLevel,
  findOwned,
  freezeReturns,
  generateTier6ParadoxItem,
  INVENTORY_CAPACITY,
  imbueArtifact,
  isItemLockedForCrafting,
  limitPurchase,
  recomputeValue,
} from '../../../items';
/** Outpost V recipes: Tier 6 Paradox gear. */

import { isCalibratableItem } from '../../outpost';
import { canAffordServiceCost, spendServiceCost } from '../currency';
import { OUTPOST_CRAFT_STANDING_GAIN } from '../ids';
import { awardOutpostStanding } from '../standing';
import {
  type CraftBench,
  craftRngFor,
  failCraft,
  type OutpostCraftResult,
  type RequestAt,
  rebuildGearStatsForTier,
} from './kit';

export function craftAtCollapse(bench: CraftBench, req: RequestAt<'collapse'>): OutpostCraftResult {
  const { state, inv, hubId, progress, cost, reqFriction } = bench;
  switch (req.recipeId) {
    case 'collapse_paradox_imbue': {
      const item = findOwned(inv, req.itemId);
      if (!item) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(item)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (!isCalibratableItem(item)) {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (item.tier !== 5) {
        return failCraft(hubId, req.recipeId, 'invalid_item_tier', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      if (item.sockets?.lens || item.sockets?.cue)
        return failCraft(hubId, req.recipeId, 'socket_failed', progress.standingTier);
      spendServiceCost(inv.currencies, cost);
      freezeReturns(item);
      item.tier = 6;
      rebuildGearStatsForTier(item, 6);
      imbueArtifact(item);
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

    case 'collapse_paradox_forge': {
      if (inv.items.length >= INVENTORY_CAPACITY) {
        return failCraft(hubId, req.recipeId, 'inventory_full', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const rng = craftRngFor(state, hubId, req.recipeId, inv.nextId);
      const res = generateTier6ParadoxItem(rng, inv, {
        level: clampLevel(req.level),
        friction: reqFriction,
        kind: req.kind,
        weaponClass: req.weaponClass,
      });
      if (!res.ok) {
        return failCraft(hubId, req.recipeId, 'friction_required', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      limitPurchase(res.item, cost.scrip);
      addItem(inv, res.item);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: res.item,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'collapse_paradox_reforge':
      return failCraft(hubId, req.recipeId, 'affix_fixed', progress.standingTier);
  }
}
