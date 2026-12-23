/**
 * Prices and refusals of benches and vendors: what an action costs and why it is refused now.
 * Costs, limits and levels come from the simulation; nothing here has a number of its own.
 */
import { calibrateCost, rerollCost } from '../../sim/economy';
import { OUTPOST_RECIPE_CATALOG } from '../../sim/economy/outpostServices/recipes.data';
import { reforgeUnlockLevel } from '../../sim/economy/reforgeCeiling';
import { GAFFER_TIER, SUPERVISOR_TIER } from '../../sim/economy/tuning';
import {
  DYNAMIC_RARITY_TIERS,
  INVENTORY_CAPACITY,
  type Item,
  MAX_CALIBRATION,
  MAX_STIMS,
  TIER_NAMES,
} from '../../sim/items';
import type { HudState } from './state';
import { STR } from './strings';

export type Currency = 'scrip' | 'tape' | 'redactions';
export type Cost = Partial<Record<Currency, number>>;

/** An action with its price; `blocked` says why it is refused now, or is null when it works. */
export interface Offer {
  readonly cost: Cost;
  readonly blocked: string | null;
}

type Wallet = Pick<HudState, 'currencies'>;

const CURRENCIES: readonly Currency[] = ['scrip', 'tape', 'redactions'];
const list = (amounts: Cost): string =>
  CURRENCIES.filter((c) => (amounts[c] ?? 0) > 0)
    .map((c) => `${amounts[c]} ${STR.costs[c]}`)
    .join(', ');

/** "12 Alloy & Bolts", or "75 Scrip, 6 Alloy & Bolts". */
export const costText = list;

/** "3 Alloy & Bolts missing", or null when the player can pay. */
export function missingText(s: Wallet, cost: Cost): string | null {
  const short: Cost = {};
  for (const c of CURRENCIES) short[c] = Math.max(0, Math.ceil((cost[c] ?? 0) - s.currencies[c]));
  const text = list(short);
  return text ? `${text} missing` : null;
}

/** Price and refusal in one line: "12 Alloy & Bolts · 3 missing"; two currencies are both named. */
export function offerText(o: Offer): string {
  const used = CURRENCIES.filter((c) => (o.cost[c] ?? 0) > 0);
  const only = used.length === 1 && used[0] ? ` ${STR.costs[used[0]]} missing` : null;
  const reason = only && o.blocked?.endsWith(only) ? o.blocked.replace(only, ' missing') : o.blocked;
  return [costText(o.cost), reason].filter(Boolean).join(' · ');
}

export const offer = (s: Wallet, cost: Cost, refusal: string | null = null): Offer => ({
  cost,
  blocked: refusal ?? missingText(s, cost),
});

const bagRefusal = (s: Pick<HudState, 'items'>): string | null =>
  s.items.length >= INVENTORY_CAPACITY ? 'Bag full' : null;

export const buyOffer = (s: HudState, price: number, currency: Currency): Offer =>
  offer(s, { [currency]: price }, bagRefusal(s));

export const gambleOffer = (s: HudState): Offer => buyOffer(s, s.stock.gamblePrice, 'scrip');

export const stimOffer = (s: HudState): Offer =>
  offer(s, { scrip: s.stock.stimPrice }, s.stims >= MAX_STIMS ? `You hold ${s.stims}/${MAX_STIMS}` : null);

export const calibrateOffer = (s: HudState, item: Item): Offer =>
  item.calibration >= MAX_CALIBRATION
    ? { cost: {}, blocked: 'Fully calibrated' }
    : offer(s, { tape: calibrateCost(item) });

export const rerollOffer = (s: HudState, item: Item): Offer => offer(s, { scrip: rerollCost(item) });

/** Reforge at the furnace of Outpost II. */
export function reforgeOffer(s: HudState, item: Item): Offer {
  const recipe = OUTPOST_RECIPE_CATALOG.foundry_smelt_reforge;
  const level = reforgeUnlockLevel(item, s.character?.level ?? 1);
  const refusal =
    (s.outpost2?.standingTier ?? 1) < recipe.minStandingTier
      ? `Needs Standing Tier ${recipe.minStandingTier}`
      : level !== null
        ? `${TIER_NAMES[(item.tier + 1) as Item['tier']]} only from level ${level}`
        : null;
  return offer(s, recipe.baseCost, refusal);
}

/** Why a vendor has nothing to sell. */
export function emptyStockText(s: HudState, station: string): string {
  const tier = station === 'gaffer' ? GAFFER_TIER : station === 'supervisor' ? SUPERVISOR_TIER : null;
  if (tier !== null) {
    const { unlockLevel } = DYNAMIC_RARITY_TIERS[tier];
    if ((s.character?.level ?? 1) < unlockLevel)
      return `Nothing for you yet. Sells ${TIER_NAMES[tier]} modules from level ${unlockLevel}.`;
  }
  return station === 'merchant' ? 'No gear in stock.' : 'Sold out.';
}
