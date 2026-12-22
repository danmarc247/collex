import { limitPurchase } from '../../items/resale';
/** Vendor stock, restock and purchase, deterministic per seed and restock cycle. */

import { rounded } from '../../curves';
import {
  addItem,
  clampLevel,
  generateItem,
  INVENTORY_CAPACITY,
  type InventoryState,
  type Item,
  type ItemSlot,
  makeGem,
  recomputeValue,
  type Tier,
} from '../../items';
import { generateTier6ParadoxItem } from '../../items/craftingParadox';
import { createRng, deriveSeed } from '../../rng';
import type { StockEntry } from '../../traits';
import { isCalibratableItem, outpostItemEconomy } from '../outpost';
import {
  OUTPOST_SERVICE_HUB_IDS,
  OUTPOST_TRADE_STANDING_GAIN,
  type OutpostServiceHubId,
  type StandingTier,
} from './ids';
import type { OutpostServicesState } from './schemas';
import { OUTPOST_SERVICE_CATALOG } from './services.data';
import { awardOutpostStanding, isOutpostUnlocked } from './standing';
import { HUB_VENDOR_BLUEPRINTS, type OfferBlueprint } from './vendor.data';

export interface OutpostVendorOffer extends StockEntry {
  readonly index: number;
  readonly offerId: string;
  readonly hubId: OutpostServiceHubId;
  readonly minStandingTier: StandingTier;
  readonly stockTier: Tier;
  readonly specialtyTag: string;
  readonly unlocked: boolean;
  readonly sold: boolean;
}

export interface OutpostVendorInventory {
  readonly hubId: OutpostServiceHubId;
  readonly vendorTitle: string;
  readonly unlocked: boolean;
  readonly standingTier: StandingTier;
  readonly restockCycle: number;
  readonly offers: readonly OutpostVendorOffer[];
}

export interface VendorGenerationContext {
  readonly level: number;
  readonly friction?: number;
  readonly deaths?: number;
}

function computeOfferPrice(item: Item, currency: StockEntry['currency'], standingTier: StandingTier): number {
  const discount = 1 - (standingTier - 1) * 0.05;
  if (currency === 'scrip') {
    return Math.max(10, rounded(item.value * 2.2 * discount));
  }
  if (currency === 'tape') {
    return Math.max(3, rounded(outpostItemEconomy(item).scrapTape * 1.4 * discount));
  }
  return Math.max(1, item.tier >= 6 ? 6 : item.tier >= 5 ? 4 : item.tier >= 4 ? 3 : 2);
}

function stockItemIdFor(hubId: OutpostServiceHubId, cycle: number, index: number): number {
  const hubOffset = OUTPOST_SERVICE_HUB_IDS.indexOf(hubId) + 1;
  return -(cycle * 100 + hubOffset * 20 + index + 1);
}

/**
 * Generates deterministic specialized vendor inventory for `hubId` at its current `restockCycle`.
 * Only offers whose `minStandingTier <= progress.standingTier` are marked `unlocked: true`.
 */
export function generateOutpostVendorStock(
  state: OutpostServicesState,
  hubId: OutpostServiceHubId,
  ctx: VendorGenerationContext,
): OutpostVendorInventory {
  const spec = OUTPOST_SERVICE_CATALOG[hubId];
  const progress = state.hubs[hubId];
  const hubUnlocked = isOutpostUnlocked(state, hubId);
  const level = clampLevel(ctx.level);
  const friction = Math.max(0, Math.min(100, ctx.friction ?? 0));
  const deaths = Math.max(0, Math.floor(ctx.deaths ?? 0));
  const blueprints = HUB_VENDOR_BLUEPRINTS[hubId];

  const offers: OutpostVendorOffer[] = [];
  for (let i = 0; i < blueprints.length; i++) {
    const bp = blueprints[i] as OfferBlueprint;
    const rng = createRng(
      deriveSeed(state.seed, `outpost_vendor:${hubId}:cycle:${progress.restockCycle}:slot:${i}`),
    );
    const idSource = { nextId: stockItemIdFor(hubId, progress.restockCycle, i) };

    let item: Item;
    if (bp.paradox && friction > 0) {
      const paradoxRes = generateTier6ParadoxItem(rng, idSource, {
        level,
        friction,
        kind: bp.kind as ItemSlot | undefined,
        weaponClass: bp.weaponClass,
      });
      item = paradoxRes.ok
        ? paradoxRes.item
        : generateItem(rng, idSource, {
            level,
            tier: 5,
            kind: bp.kind,
            weaponClass: bp.weaponClass,
            friction,
          });
    } else if (bp.kind === 'lens' || bp.kind === 'cue') {
      item = makeGem(rng, idSource, bp.kind, level, bp.tier, bp.base);
    } else {
      const effectiveTier: Tier = bp.paradox ? 5 : bp.tier;
      item = generateItem(rng, idSource, {
        level,
        tier: effectiveTier,
        kind: bp.kind,
        weaponClass: bp.weaponClass,
        base: bp.base,
        friction,
        allowExotic: effectiveTier >= 4,
      });
    }

    if (
      deaths > 0 &&
      isCalibratableItem(item) &&
      item.kind !== 'weapon' &&
      item.calibration === 0 &&
      spec.maxCalibrationPip > 0
    ) {
      item.calibration = Math.min(deaths, 3, spec.maxCalibrationPip);
      recomputeValue(item);
    }

    // Reassign deterministic negative stock id even if generateItem generated sub-parts.
    item.id = stockItemIdFor(hubId, progress.restockCycle, i);

    const unlocked = hubUnlocked && progress.standingTier >= bp.minStandingTier;
    const sold = progress.purchasedOfferIndices.includes(i);
    offers.push({
      index: i,
      offerId: `${hubId}:c${progress.restockCycle}:i${i}`,
      hubId,
      minStandingTier: bp.minStandingTier,
      stockTier: item.tier,
      specialtyTag: bp.specialtyTag,
      item,
      price: computeOfferPrice(item, bp.currency, progress.standingTier),
      currency: bp.currency,
      unlocked,
      sold,
    });
  }

  return {
    hubId,
    vendorTitle: spec.vendorTitle,
    unlocked: hubUnlocked,
    standingTier: progress.standingTier,
    restockCycle: progress.restockCycle,
    offers,
  };
}

/**
 * Triggers a unique restock cycle for a single Outpost II–V hub without affecting any other outpost.
 */
export function triggerOutpostRestock(state: OutpostServicesState, hubId: OutpostServiceHubId): number {
  const progress = state.hubs[hubId];
  progress.restockCycle += 1;
  progress.purchasedOfferIndices = [];
  return progress.restockCycle;
}

export type OutpostVendorBuyFailureReason =
  | 'outpost_locked'
  | 'invalid_offer'
  | 'standing_too_low'
  | 'already_sold'
  | 'inventory_full'
  | 'insufficient_currency';

export interface OutpostVendorBuyResult {
  readonly ok: boolean;
  readonly reason?: OutpostVendorBuyFailureReason;
  readonly hubId: OutpostServiceHubId;
  readonly offerId: string | null;
  readonly item: Item | null;
  readonly pricePaid: number;
  readonly currency: StockEntry['currency'] | null;
  readonly newStandingTier: StandingTier;
}

/**
 * Purchases an unlocked, unsold offer from an Outpost II–V vendor kiosk, assigning a fresh
 * positive bag item id, deducting currency, and advancing hub standing.
 */
export function buyOutpostVendorOffer(
  state: OutpostServicesState,
  inv: InventoryState,
  hubId: OutpostServiceHubId,
  offerIndex: number,
  ctx: VendorGenerationContext,
): OutpostVendorBuyResult {
  const progress = state.hubs[hubId];
  if (!isOutpostUnlocked(state, hubId)) {
    return {
      ok: false,
      reason: 'outpost_locked',
      hubId,
      offerId: null,
      item: null,
      pricePaid: 0,
      currency: null,
      newStandingTier: progress.standingTier,
    };
  }

  const vendor = generateOutpostVendorStock(state, hubId, ctx);
  const offer = vendor.offers[offerIndex];
  if (!offer) {
    return {
      ok: false,
      reason: 'invalid_offer',
      hubId,
      offerId: null,
      item: null,
      pricePaid: 0,
      currency: null,
      newStandingTier: progress.standingTier,
    };
  }
  if (progress.standingTier < offer.minStandingTier) {
    return {
      ok: false,
      reason: 'standing_too_low',
      hubId,
      offerId: offer.offerId,
      item: null,
      pricePaid: 0,
      currency: offer.currency,
      newStandingTier: progress.standingTier,
    };
  }
  if (offer.sold) {
    return {
      ok: false,
      reason: 'already_sold',
      hubId,
      offerId: offer.offerId,
      item: null,
      pricePaid: 0,
      currency: offer.currency,
      newStandingTier: progress.standingTier,
    };
  }
  if (inv.items.length >= INVENTORY_CAPACITY) {
    return {
      ok: false,
      reason: 'inventory_full',
      hubId,
      offerId: offer.offerId,
      item: null,
      pricePaid: 0,
      currency: offer.currency,
      newStandingTier: progress.standingTier,
    };
  }
  if (inv.currencies[offer.currency] < offer.price) {
    return {
      ok: false,
      reason: 'insufficient_currency',
      hubId,
      offerId: offer.offerId,
      item: null,
      pricePaid: 0,
      currency: offer.currency,
      newStandingTier: progress.standingTier,
    };
  }

  inv.currencies[offer.currency] -= offer.price;
  progress.purchasedOfferIndices.push(offerIndex);
  const bought: Item = { ...offer.item, id: inv.nextId++ };
  limitPurchase(bought, offer.currency === 'scrip' ? offer.price : 0);
  addItem(inv, bought);
  const standingRes = awardOutpostStanding(state, hubId, OUTPOST_TRADE_STANDING_GAIN, 'trade');

  return {
    ok: true,
    hubId,
    offerId: offer.offerId,
    item: bought,
    pricePaid: offer.price,
    currency: offer.currency,
    newStandingTier: standingRes.newTier,
  };
}
