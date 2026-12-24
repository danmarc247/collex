/** Prices before the click: what a panel promises is what the simulation does. */
import { describe, expect, test } from 'vitest';
import { initialHudState } from '../../../src/game/hud';
import {
  buyOffer,
  calibrateOffer,
  emptyStockText,
  missingText,
  offer,
  offerText,
  reforgeOffer,
  rerollOffer,
  stimOffer,
} from '../../../src/game/hud/prices';
import type { HudState } from '../../../src/game/hud/state';
import { createRng } from '../../../src/sim/core';
import { calibrateCost, rerollCost } from '../../../src/sim/economy';
import {
  DYNAMIC_RARITY_TIERS,
  generateItem,
  INVENTORY_CAPACITY,
  type InventoryState,
  type Item,
  MAX_CALIBRATION,
  type Tier,
} from '../../../src/sim/items';
import { Run } from '../../../src/sim/world/traits';
import { inv, runState } from '../sim/helpers';
import { atOutpost, fillPurse, give, HUB_DEPTH, raiseStanding, use } from '../sim/outpostPlay';

const createInventory = (): InventoryState => ({
  items: [],
  equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
  currencies: { scrip: 5000, tape: 500, redactions: 50 },
  stims: 0,
  nextId: 1,
});
const RARE = DYNAMIC_RARITY_TIERS[3].unlockLevel;
const rng = createRng(7);
const gear = (tier: Tier = 1): Item =>
  generateItem(rng, createInventory(), { level: 8, tier, kind: 'chest', friction: 0 });
const at = (level: number, more: Partial<HudState> = {}): HudState => ({
  ...initialHudState(),
  currencies: { scrip: 5000, tape: 500, redactions: 50 },
  character: { level, xp: 0, xpNext: 1, weaponClass: 'baton', hasWeapon: true },
  outpost2: { standingTier: 2 } as HudState['outpost2'],
  ...more,
});

describe('missing amounts', () => {
  test('Not enough Tape: a price of 12 with 9 in the bag says that 3 are missing', () => {
    const s = { currencies: { scrip: 0, tape: 9, redactions: 0 } };
    expect(missingText(s, { tape: 12 })).toBe('3 Alloy & Bolts missing');
    expect(missingText(s, { tape: 9 })).toBeNull();
    expect(missingText(s, { scrip: 75, tape: 12 })).toBe('75 Scrip, 3 Alloy & Bolts missing');
  });

  test('price and missing amount in one line name a single currency once', () => {
    const s = { currencies: { scrip: 60, tape: 9, redactions: 0 } };
    expect(offerText(offer(s, { tape: 12 }))).toBe('12 Alloy & Bolts · 3 missing');
    expect(offerText(offer(s, { scrip: 75, tape: 6 }))).toBe('75 Scrip, 6 Alloy & Bolts · 15 Scrip missing');
    expect(offerText(offer(s, { tape: 9 }))).toBe('9 Alloy & Bolts');
  });

  test('calibrate and reroll show the cost of the simulation', () => {
    const item = gear();
    expect(calibrateOffer(at(8), item)).toEqual({ cost: { tape: calibrateCost(item) }, blocked: null });
    expect(rerollOffer(at(8), item)).toEqual({ cost: { scrip: rerollCost(item) }, blocked: null });
    expect(calibrateOffer(at(8), { ...item, calibration: MAX_CALIBRATION }).blocked).toBe('Fully calibrated');
  });

  test('a full bag and a full stim pouch are named', () => {
    const items = Array.from({ length: INVENTORY_CAPACITY }, () => gear());
    expect(buyOffer(at(8, { items }), 10, 'scrip').blocked).toBe('Bag full');
    expect(buyOffer(at(8), 10, 'scrip').blocked).toBeNull();
    expect(stimOffer(at(8, { stims: 5 })).blocked).toBe('You hold 5/5');
  });
});

describe('rarity limits', () => {
  test('reforge: the panel refuses exactly what the furnace refuses, and names the level', () => {
    const sim = atOutpost(HUB_DEPTH.hub_foundry);
    raiseStanding(sim, 'hub_foundry', 2);
    for (const tier of [1, 2, 3, 4] as const) {
      for (let level = 1; level <= 30; level++) {
        sim.world.set(Run, { ...runState(sim), level });
        fillPurse(sim);
        const item = give(sim, tier);
        const promised = reforgeOffer(at(level), item).blocked;
        const request = { recipeId: 'foundry_smelt_reforge', itemId: item.id } as const;
        const answer = use(sim, { type: 'outpost_craft', hubId: 'hub_foundry', request });
        expect(answer.action, `tier ${tier}, level ${level}: ${promised}`).toBe(
          promised ? 'denied' : 'craft',
        );
        inv(sim).items.pop();
      }
    }
    expect(reforgeOffer(at(RARE - 1), gear(2)).blocked).toBe(`Rare only from level ${RARE}`);
  });

  test('empty vendor: locked below the level of its tier, sold out from there on', () => {
    for (const station of ['gaffer', 'supervisor']) {
      expect(emptyStockText(at(RARE - 1), station)).toBe(
        `Nothing for you yet. Sells Rare modules from level ${RARE}.`,
      );
      expect(emptyStockText(at(RARE), station)).toBe('Sold out.');
    }
    expect(emptyStockText(at(1), 'merchant')).toBe('No gear in stock.');
  });
});
