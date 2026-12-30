import { levelScale, SCRAP_PER_LEVEL, TIER_SCRAP, TIER_VALUE, VALUE_GROWTH } from './tuning';
import type { Item } from './types';

/** Alloy & Bolts from plain gear of this level and tier. Prices of the workshop follow it. */
export function salvageYield(level: number, tier: Item['tier']): number {
  return Math.round((1 + SCRAP_PER_LEVEL * Math.max(1, level)) * TIER_SCRAP[tier]);
}
function salvage(level: number, tier: Item['tier'], calibration: number) {
  return Math.max(1, salvageYield(level, tier) + calibration);
}
export function scrapValue(item: Item) {
  if (item.kind === 'prop') return 1;
  return Math.min(item.resale?.tape ?? Infinity, salvage(item.level, item.tier, item.calibration));
}

/** Do not let paid upgrades create a higher cash or salvage return. */
export function freezeReturns(item: Item) {
  item.resale = { scrip: item.value, tape: scrapValue(item) };
}

/** No conversion from rare currencies into cash. Preserve at most half the Scrip actually spent. */
export function limitPurchase(item: Item, scrip: number) {
  const common = Math.round(TIER_VALUE[1] * levelScale(item.level, VALUE_GROWTH));
  item.value = Math.min(item.value, common, Math.floor(scrip / 2));
  item.resale = { scrip: item.value, tape: Math.min(scrapValue(item), salvage(item.level, 1, 0)) };
}
