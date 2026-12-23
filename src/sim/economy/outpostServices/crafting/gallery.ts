import { freezeReturns, limitPurchase } from '../../../items/resale';
/** Outpost III recipes: Lens and Cue gems and the sockets they go into. */

import { rounded } from '../../../curves';
import {
  addItem,
  clampLevel,
  findOwned,
  GEMS,
  INVENTORY_CAPACITY,
  makeGem,
  recomputeValue,
  type Tier,
} from '../../../items';
import { extractSocketGem, insertSocketGem, isItemLockedForCrafting } from '../../../items/craftingParadox';
import { canAffordServiceCost, spendServiceCost } from '../currency';
import { OUTPOST_CRAFT_STANDING_GAIN } from '../ids';
import { awardOutpostStanding } from '../standing';
import { synthesizedGemTier } from './gemTier';
import {
  type CraftBench,
  craftRngFor,
  failCraft,
  type OutpostCraftFailureReason,
  type OutpostCraftResult,
  type RequestAt,
} from './kit';

export function craftAtGallery(bench: CraftBench, req: RequestAt<'gallery'>): OutpostCraftResult {
  const { state, inv, hubId, progress, cost, sectorLevel } = bench;
  switch (req.recipeId) {
    case 'gallery_synthesize_lens':
    case 'gallery_synthesize_cue': {
      if (inv.items.length >= INVENTORY_CAPACITY) {
        return failCraft(hubId, req.recipeId, 'inventory_full', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      const gemKind = req.recipeId === 'gallery_synthesize_lens' ? 'lens' : 'cue';
      const rng = craftRngFor(state, hubId, req.recipeId, inv.nextId);
      const gemTier = synthesizedGemTier(progress.standingTier);
      const gemLevel = clampLevel(req.level ?? sectorLevel);
      spendServiceCost(inv.currencies, cost);
      const gem = makeGem(rng, inv, gemKind, gemLevel, gemTier, req.gemBaseId);
      limitPurchase(gem, cost.scrip);
      addItem(inv, gem);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: gem,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'gallery_socket_assemble': {
      const res = insertSocketGem(inv, req.frameId, req.gemId);
      if (!res.ok) {
        const mapped: OutpostCraftFailureReason =
          res.reason === 'frame_not_found' || res.reason === 'gem_not_found'
            ? 'item_not_found'
            : res.reason === 'frame_locked' ||
                res.reason === 'gem_locked' ||
                res.reason === 'existing_gem_locked'
              ? 'item_locked'
              : res.reason === 'insufficient_currencies'
                ? 'insufficient_currencies'
                : 'socket_failed';
        return failCraft(hubId, req.recipeId, mapped, progress.standingTier);
      }
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: res.cost,
        item: res.frame,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'gallery_socket_extract': {
      const res = extractSocketGem(inv, req.frameId, req.slotKind);
      if (!res.ok) {
        const mapped: OutpostCraftFailureReason =
          res.reason === 'frame_not_found'
            ? 'item_not_found'
            : res.reason === 'frame_locked' || res.reason === 'gem_locked'
              ? 'item_locked'
              : res.reason === 'inventory_full'
                ? 'inventory_full'
                : res.reason === 'insufficient_currencies'
                  ? 'insufficient_currencies'
                  : 'socket_failed';
        return failCraft(hubId, req.recipeId, mapped, progress.standingTier);
      }
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: res.cost,
        item: res.extractedGem,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }

    case 'gallery_optics_tune': {
      const gem = findOwned(inv, req.gemId);
      if (!gem) return failCraft(hubId, req.recipeId, 'item_not_found', progress.standingTier);
      if (isItemLockedForCrafting(gem)) {
        return failCraft(hubId, req.recipeId, 'item_locked', progress.standingTier);
      }
      if (gem.kind !== 'lens' && gem.kind !== 'cue') {
        return failCraft(hubId, req.recipeId, 'invalid_item_kind', progress.standingTier);
      }
      if (gem.tier >= 5) {
        return failCraft(hubId, req.recipeId, 'invalid_item_tier', progress.standingTier);
      }
      if (!canAffordServiceCost(inv.currencies, cost)) {
        return failCraft(hubId, req.recipeId, 'insufficient_currencies', progress.standingTier);
      }
      spendServiceCost(inv.currencies, cost);
      freezeReturns(gem);
      gem.tier = (gem.tier + 1) as Tier;
      const def = GEMS.find((g) => g.id === gem.base);
      if (def) {
        const current = gem.stats[def.stat.key] ?? def.stat.base;
        gem.stats[def.stat.key] = Math.max(current + 1, rounded(current * 1.2));
      }
      recomputeValue(gem);
      const st = awardOutpostStanding(state, hubId, OUTPOST_CRAFT_STANDING_GAIN, 'craft');
      return {
        ok: true,
        hubId,
        recipeId: req.recipeId,
        costSpent: cost,
        item: gem,
        currenciesGained: { scrip: 0, tape: 0, redactions: 0 },
        newStandingTier: st.newTier,
      };
    }
  }
}
