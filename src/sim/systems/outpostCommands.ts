/**
 * Trading, crafting and restocking at Outposts II to V, and what Outposts III to V offer the HUD.
 * Every outpost uses the same commands; prices, recipes and goods come from `economy/outpostServices`.
 * A refused command changes nothing and says why in its `outpost_service` event.
 */
import type { Command } from '../actions';
import {
  awardOutpostStanding,
  buyOutpostVendorOffer,
  executeOutpostRecipe,
  generateOutpostVendorStock,
  isOutpostUnlocked,
  OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP,
  OUTPOST_RECIPE_CATALOG,
  OUTPOST_SERVICE_CATALOG,
  OUTPOST_SERVICE_HUB_IDS,
  type OutpostCraftOrder,
  type OutpostCraftRequest,
  type OutpostServiceHubId,
  type OutpostServicesState,
  type OutpostVendorOffer,
  restock,
  restockContext,
  restockPrice,
  STANDING_THRESHOLDS,
  type StandingTier,
  triggerOutpostRestock,
} from '../economy';
import { craftRefusal } from '../economy/craftAccess';
import { findOwned, maxEligibleTierForLevel } from '../items';
import { restockLevel, vendorStock } from './flowState';
import { emit, inventory, run, type SimInternal } from './internal';

/** Outposts with a catalogue shop. Outpost II sells through its merchant. */
export type CatalogHubId = Exclude<OutpostServiceHubId, 'hub_foundry'>;

export interface OutpostServices {
  readonly hubId: CatalogHubId;
  readonly standingPoints: number;
  readonly standingTier: StandingTier;
  /** Points at which the next standing begins; null at the highest. */
  readonly nextStandingAt: number | null;
  readonly restockPrice: number;
  /** `unlocked` is false while the standing or the character's level is too low for the offer. */
  readonly offers: readonly OutpostVendorOffer[];
}

type OutpostCommand = Extract<Command, { type: 'outpost_buy' | 'outpost_craft' | 'outpost_restock' }>;
type Refusal = string | null;

/** The outpost the player is in, when it is one of II to V and open. */
function openHub(sim: SimInternal): { hubId: OutpostServiceHubId; state: OutpostServicesState } | null {
  const r = run(sim.world);
  const state = sim.outpostServices;
  if (!state || r.flow !== 'playing' || r.scene !== 'hub') return null;
  const hubId = OUTPOST_SERVICE_HUB_IDS.find((id) => OUTPOST_SERVICE_CATALOG[id].sector - 1 === r.depth);
  return hubId && isOutpostUnlocked(state, hubId) ? { hubId, state } : null;
}

const stockContext = (sim: SimInternal) => {
  const r = run(sim.world);
  return { level: restockLevel(sim), friction: r.friction, deaths: r.deaths };
};

/** What the outpost offers now, for the HUD. Null outside Outposts III to V. */
export function outpostServices(sim: SimInternal): OutpostServices | null {
  const open = openHub(sim);
  if (!open || open.hubId === 'hub_foundry') return null;
  const { hubId, state } = open;
  const { standingPoints, standingTier } = state.hubs[hubId];
  const ceiling = maxEligibleTierForLevel(Math.max(1, run(sim.world).level));
  return {
    hubId,
    standingPoints,
    standingTier,
    nextStandingAt: standingTier < 4 ? STANDING_THRESHOLDS[(standingTier + 1) as StandingTier] : null,
    restockPrice: restockPrice(restockLevel(sim)),
    offers: generateOutpostVendorStock(state, hubId, stockContext(sim)).offers.map((offer) => ({
      ...offer,
      unlocked: offer.unlocked && offer.item.tier <= ceiling,
    })),
  };
}

/** Calibration at Outposts III to V is the standard one; a successful step also raises the standing. */
export function creditOutpostCalibration(sim: SimInternal): void {
  const open = openHub(sim);
  if (open && open.hubId !== 'hub_foundry')
    awardOutpostStanding(open.state, open.hubId, OUTPOST_CALIBRATE_STANDING_GAIN_PER_PIP, 'craft');
}

function buy(sim: SimInternal, state: OutpostServicesState, hubId: CatalogHubId, index: number): Refusal {
  const offer = outpostServices(sim)?.offers[index];
  if (offer && !offer.unlocked && state.hubs[hubId].standingTier >= offer.minStandingTier)
    return 'level_too_low';
  const result = buyOutpostVendorOffer(state, inventory(sim.world), hubId, index, stockContext(sim));
  return result.ok ? null : (result.reason ?? 'invalid_offer');
}

/** Adds what only the simulation decides: level and Friction. Nothing else of the order is trusted. */
function requestFor(sim: SimInternal, order: OutpostCraftOrder): OutpostCraftRequest {
  const { friction } = run(sim.world);
  const level = restockLevel(sim);
  switch (order.recipeId) {
    case 'gallery_synthesize_lens':
    case 'gallery_synthesize_cue':
      return { recipeId: order.recipeId, level };
    case 'collapse_paradox_forge':
      return { recipeId: order.recipeId, level, friction };
    case 'collapse_paradox_imbue':
    case 'collapse_paradox_reforge':
      return { recipeId: order.recipeId, itemId: order.itemId, friction };
    default:
      return order;
  }
}

function craft(
  sim: SimInternal,
  state: OutpostServicesState,
  hubId: OutpostServiceHubId,
  order: OutpostCraftOrder,
): Refusal {
  if (!Object.hasOwn(OUTPOST_RECIPE_CATALOG, order.recipeId)) return 'invalid_request';
  if (OUTPOST_RECIPE_CATALOG[order.recipeId].hubId !== hubId) return 'wrong_outpost';
  const { level, friction } = run(sim.world);
  const inv = inventory(sim.world);
  const id = 'itemId' in order ? order.itemId : 'gemId' in order ? order.gemId : null;
  const item = id === null ? undefined : findOwned(inv, id);
  const access = { standingTier: state.hubs[hubId].standingTier, friction, level };
  const closed = craftRefusal(order.recipeId, access, item ?? undefined);
  if (closed) return closed.reason;
  const result = executeOutpostRecipe(state, inv, hubId, requestFor(sim, order), level);
  return result.ok ? null : (result.reason ?? 'invalid_request');
}

function restockShop(sim: SimInternal, state: OutpostServicesState, hubId: OutpostServiceHubId): Refusal {
  const inv = inventory(sim.world);
  const level = restockLevel(sim);
  const stock = hubId === 'hub_foundry' ? vendorStock(sim) : null;
  const price = stock?.restockPrice ?? restockPrice(level);
  if (inv.currencies.scrip < price) return 'insufficient_currencies';
  inv.currencies.scrip -= price;
  triggerOutpostRestock(state, hubId);
  if (stock) restock(sim.rng.loot, stock, inv, restockContext(run(sim.world), level));
  return null;
}

function carryOut(sim: SimInternal, cmd: OutpostCommand): Refusal {
  const open = openHub(sim);
  if (open?.hubId !== cmd.hubId) return 'not_here';
  switch (cmd.type) {
    case 'outpost_buy':
      return open.hubId === 'hub_foundry'
        ? 'invalid_request'
        : buy(sim, open.state, open.hubId, cmd.offerIndex);
    case 'outpost_craft':
      return craft(sim, open.state, open.hubId, cmd.request);
    case 'outpost_restock':
      return restockShop(sim, open.state, open.hubId);
  }
}

const ACTION = { outpost_buy: 'buy', outpost_craft: 'craft', outpost_restock: 'restock' } as const;

/** Runs a shared outpost command. False: not one of them. */
export function outpostCommand(sim: SimInternal, cmd: Command): boolean {
  if (cmd.type !== 'outpost_buy' && cmd.type !== 'outpost_craft' && cmd.type !== 'outpost_restock')
    return false;
  const reason = carryOut(sim, cmd);
  if (reason === null) sim.statsDirty = true;
  emit(sim, {
    type: 'outpost_service',
    hubId: cmd.hubId,
    action: reason === null ? ACTION[cmd.type] : 'denied',
    tier: sim.outpostServices?.hubs[cmd.hubId]?.standingTier,
    recipeId: cmd.type === 'outpost_craft' ? cmd.request.recipeId : undefined,
    reason: reason ?? undefined,
  });
  return true;
}
