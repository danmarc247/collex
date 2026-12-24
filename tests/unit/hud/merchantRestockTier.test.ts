import { expect, test } from 'vitest';
import { RESTOCK_TIER_EFFECTS } from '../../../src/game/hud/stations/merchant';
import { OUTPOST2_RESTOCK_TIERS } from '../../../src/sim/systems/act2FoundryHazards';

test('Restock tier text: the merchant promises what the simulation gives', () => {
  for (const tier of [1, 2, 3] as const) {
    const { repairDiscountPct, maxCalibrationTier } = OUTPOST2_RESTOCK_TIERS[tier];
    const price = repairDiscountPct === 0 ? 'Full repair price' : `Repairs ${repairDiscountPct}% cheaper`;
    const cleats = tier === 2 ? ', traction cleats' : '';
    expect(RESTOCK_TIER_EFFECTS[tier]).toBe(
      `${price}, heat shield up to MK-${'I'.repeat(maxCalibrationTier)}${cleats}`,
    );
  }
});
