import { describe, expect, test } from 'vitest';
import {
  type CurrencyCost,
  createOutpostServicesState,
  executeOutpostRecipe,
  generateOutpostVendorStock,
  OUTPOST_RECIPE_CATALOG,
  OUTPOST_SERVICE_HUB_IDS,
  type OutpostRecipeId,
  restockPrice,
  type StandingTier,
  scrapValue,
} from '../../../src/sim/economy';
import type { InventoryState } from '../../../src/sim/items';

/**
 * Prices at which nobody earns anything. If no step gains value at one set of positive prices, no
 * chain of these steps, in any order and number, can end with more of one currency and not less of another.
 */
const WORTH: CurrencyCost = { scrip: 1, tape: 3, redactions: 60 };
const worth = (c: CurrencyCost) =>
  c.scrip * WORTH.scrip + c.tape * WORTH.tape + c.redactions * WORTH.redactions;

const STANDINGS: readonly StandingTier[] = [1, 2, 3, 4];
/** Restock levels from the first outpost to the level cap. */
const LEVELS = [5, 10, 15, 20, 25, 30];
const START: CurrencyCost = { scrip: 10_000, tape: 1000, redactions: 100 };

const conversions = (Object.keys(OUTPOST_RECIPE_CATALOG) as OutpostRecipeId[]).filter(
  (id) => OUTPOST_RECIPE_CATALOG[id].kind === 'conversion',
);

const createInventory = (): InventoryState => ({
  nextId: 1,
  stims: 0,
  items: [],
  equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
  currencies: { scrip: 0, tape: 0, redactions: 0 },
});

function openState(seed: number, standing: StandingTier) {
  const state = createOutpostServicesState(seed, 5);
  for (const hub of OUTPOST_SERVICE_HUB_IDS) state.hubs[hub].standingTier = standing;
  return state;
}

describe('money cannot be made in a circle at the outposts', () => {
  test('no conversion of currencies gains value, at any standing', () => {
    const currencyOnly = conversions.filter((id) => id !== 'foundry_smelt_gear');
    expect(currencyOnly).toEqual([
      'foundry_scrip_to_tape',
      'bleach_mint_redaction',
      'bleach_declassify_redaction',
    ]);
    for (const standing of STANDINGS) {
      for (const recipeId of currencyOnly) {
        const inv = createInventory();
        Object.assign(inv.currencies, START);
        const { hubId } = OUTPOST_RECIPE_CATALOG[recipeId];
        const result = executeOutpostRecipe(openState(1, standing), inv, hubId, { recipeId } as never);
        expect(result.ok, recipeId).toBe(true);
        expect(worth(inv.currencies), recipeId).toBeLessThanOrEqual(worth(START));
      }
    }
  });

  // An offer is sold once per restock, so a whole restock is the smallest circle. Offers for Cipher
  // Keys are not covered: they still sell for more than the keys cost to make.
  test('buying everything for Scrip or Alloy and bringing it back does not pay for the restock', () => {
    let checked = 0;
    for (const hub of OUTPOST_SERVICE_HUB_IDS)
      for (const standing of STANDINGS)
        for (const level of LEVELS)
          for (let seed = 1; seed <= 20; seed++) {
            const state = openState(seed, standing);
            let gain = -restockPrice(level);
            for (const o of generateOutpostVendorStock(state, hub, { level }).offers) {
              if (!o.unlocked || o.currency === 'redactions') continue;
              const paid = o.price * WORTH[o.currency];
              const sellScrip = o.item.value;
              const scrapTape = scrapValue(o.item);
              const inv = createInventory();
              inv.items.push({ ...o.item, id: 1 });
              executeOutpostRecipe(state, inv, 'hub_foundry', { recipeId: 'foundry_smelt_gear', itemId: 1 });
              const best = Math.max(sellScrip, scrapTape * WORTH.tape, worth(inv.currencies));
              gain += Math.max(0, best - paid);
              checked++;
            }
            expect(gain, `${hub} level ${level} standing ${standing} seed ${seed}`).toBeLessThanOrEqual(0);
          }
    expect(checked).toBeGreaterThan(1000);
  });

  test('declassifying gives no standing', () => {
    const state = openState(1, 1);
    const inv = createInventory();
    inv.currencies.redactions = 1;
    executeOutpostRecipe(state, inv, 'hub_bleach', { recipeId: 'bleach_declassify_redaction' });
    expect(inv.currencies).toMatchObject({ scrip: 45, tape: 3, redactions: 0 });
    expect(state.hubs.hub_bleach.standingPoints).toBe(0);
  });
});
