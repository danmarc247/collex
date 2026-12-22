/**
 * The services of Outpost IV in play: the shop, the vault's recipes, calibration and restocking.
 * Trading, crafting and calibrating raise the standing, and standing opens recipes and offers.
 * The rules and prices are in `economy/outpostServices`.
 */
import type { Command } from '../actions';
import {
  buyOutpostVendorOffer,
  CALIBRATION_TIER_SPECS,
  calibrateAtOutpostService,
  executeOutpostRecipe,
  generateOutpostVendorStock,
  isOutpostUnlocked,
  OUTPOST_RECIPE_CATALOG,
  OUTPOST_SERVICE_CATALOG,
  type OutpostRecipeSpec,
  type OutpostServicesState,
  type OutpostVendorOffer,
  restockPrice,
  STANDING_THRESHOLDS,
  type StandingTier,
  triggerOutpostRestock,
} from '../economy';
import { findOwned, maxEligibleTierForLevel } from '../items';
import { resolveHubDepth, restockLevel } from './flowState';
import { emit, inventory, run, type SimInternal } from './internal';

const HUB = 'hub_bleach';
/** Tier an item has after the frame ascension. */
const ASCENDED_TIER = 5;

export type Outpost4Command = Extract<Command, { type: `outpost4_${string}` }>;

export interface Outpost4Services {
  readonly standingPoints: number;
  readonly standingTier: StandingTier;
  /** Points at which the next standing begins; null at the highest. */
  readonly nextStandingAt: number | null;
  readonly maxCalibration: number;
  readonly restockPrice: number;
  readonly recipes: readonly (OutpostRecipeSpec & { readonly unlocked: boolean })[];
  /** `unlocked` is false while the standing or the character's level is too low for the offer. */
  readonly offers: readonly OutpostVendorOffer[];
}

/** The services while the player is in Outpost IV and has opened it. */
function openServices(sim: SimInternal): OutpostServicesState | null {
  const r = run(sim.world);
  const state = sim.outpostServices;
  const here = r.flow === 'playing' && r.scene === 'hub' && r.depth === resolveHubDepth(HUB, 3);
  return here && state && isOutpostUnlocked(state, HUB) ? state : null;
}

const stockContext = (sim: SimInternal) => {
  const r = run(sim.world);
  return { level: restockLevel(sim), friction: r.friction, deaths: r.deaths };
};

const tierCeiling = (sim: SimInternal) => maxEligibleTierForLevel(Math.max(1, run(sim.world).level));

/** What the outpost offers now, for the HUD. Null anywhere else. */
export function outpost4Services(sim: SimInternal): Outpost4Services | null {
  const state = openServices(sim);
  if (!state) return null;
  const { standingPoints, standingTier } = state.hubs[HUB];
  const ceiling = tierCeiling(sim);
  return {
    standingPoints,
    standingTier,
    nextStandingAt: standingTier < 4 ? STANDING_THRESHOLDS[(standingTier + 1) as StandingTier] : null,
    maxCalibration: CALIBRATION_TIER_SPECS[OUTPOST_SERVICE_CATALOG[HUB].calibrationTier].maxPip,
    restockPrice: restockPrice(restockLevel(sim)),
    recipes: OUTPOST_SERVICE_CATALOG[HUB].recipeIds.map((id) => {
      const recipe = OUTPOST_RECIPE_CATALOG[id];
      const allowed = id !== 'bleach_frame_ascend' || ceiling >= ASCENDED_TIER;
      return { ...recipe, unlocked: standingTier >= recipe.minStandingTier && allowed };
    }),
    offers: generateOutpostVendorStock(state, HUB, stockContext(sim)).offers.map((offer) => ({
      ...offer,
      unlocked: offer.unlocked && offer.item.tier <= ceiling,
    })),
  };
}

function buy(sim: SimInternal, state: OutpostServicesState, offerIndex: number): boolean {
  if (!outpost4Services(sim)?.offers[offerIndex]?.unlocked) return false;
  return buyOutpostVendorOffer(state, inventory(sim.world), HUB, offerIndex, stockContext(sim)).ok;
}

function craft(
  sim: SimInternal,
  state: OutpostServicesState,
  request: Extract<Outpost4Command, { type: 'outpost4_craft' }>['request'],
): boolean {
  const recipe = outpost4Services(sim)?.recipes.find((r) => r.id === request.recipeId);
  if (!recipe?.unlocked) return false;
  return executeOutpostRecipe(state, inventory(sim.world), HUB, request, run(sim.world).level).ok;
}

function calibrate(sim: SimInternal, state: OutpostServicesState, itemId: number, pips: number): boolean {
  const inv = inventory(sim.world);
  return findOwned(inv, itemId) !== null && calibrateAtOutpostService(state, inv, HUB, itemId, pips).ok;
}

function restockShop(sim: SimInternal, state: OutpostServicesState): boolean {
  const inv = inventory(sim.world);
  const price = restockPrice(restockLevel(sim));
  if (inv.currencies.scrip < price) return false;
  inv.currencies.scrip -= price;
  triggerOutpostRestock(state, HUB);
  return true;
}

/** Runs a command of Outpost IV. Refused anywhere else, with nothing spent. False: not its command. */
export function outpost4Command(sim: SimInternal, cmd: Command): boolean {
  const state = openServices(sim);
  let done = false;
  let action: 'buy' | 'craft' | 'calibrate' | 'restock';
  let recipeId: string | undefined;
  switch (cmd.type) {
    case 'outpost4_buy':
      action = 'buy';
      done = state !== null && buy(sim, state, cmd.offerIndex);
      break;
    case 'outpost4_craft':
      action = 'craft';
      recipeId = cmd.request.recipeId;
      done = state !== null && craft(sim, state, cmd.request);
      break;
    case 'outpost4_calibrate':
      action = 'calibrate';
      done = state !== null && calibrate(sim, state, cmd.itemId, cmd.pips ?? 1);
      break;
    case 'outpost4_restock':
      action = 'restock';
      done = state !== null && restockShop(sim, state);
      break;
    default:
      return false;
  }
  if (done) sim.statsDirty = true;
  emit(sim, {
    type: 'outpost_service',
    hubId: HUB,
    action: done ? action : 'denied',
    tier: state?.hubs[HUB].standingTier,
    recipeId,
  });
  return true;
}
