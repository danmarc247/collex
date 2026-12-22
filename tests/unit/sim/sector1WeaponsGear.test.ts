import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  calibrateItemAtOutpost,
  calibrationStatMultiplier,
  canAffordOutpostCalibration,
  OUTPOST04_MAX_CALIBRATION,
  outpostCalibrationPipScripCost,
  outpostCalibrationRangeScripCost,
  outpostCalibrationSchedule,
  outpostItemEconomy,
  previewOutpostCalibration,
  scaleStatsForCalibration,
  validateScripBalance,
} from '../../../src/sim/economy/outpost';
import { makeGem, makePropBrick } from '../../../src/sim/items/generate';
import { equip } from '../../../src/sim/items/inventory';
import { computeValue } from '../../../src/sim/items/stats';
import type { InventoryState, Item } from '../../../src/sim/items/types';
import { createRng } from '../../../src/sim/rng';

function emptyInv(scrip = 0): InventoryState {
  return {
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    stims: 2,
    currencies: { scrip, tape: 0, redactions: 0 },
    nextId: 1,
  };
}

function makeOutpostRig(inv: InventoryState): Item {
  const item: Item = {
    id: inv.nextId++,
    kind: 'chest',
    base: 'kevlar_rig',
    name: 'Outpost Rig',
    tier: 2,
    level: 1,
    weaponClass: null,
    stats: { armor: 15, retention: 25 },
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 0,
  };
  item.value = computeValue(item);
  return item;
}

describe('Sector 01 pure-sim module purity', () => {
  const ownedSimFiles = ['src/sim/economy/outpost.ts'];

  it('contains zero Three.js, DOM, Math.random, or wall-clock calls', () => {
    for (const relPath of ownedSimFiles) {
      const source = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      expect(source).not.toMatch(/from\s+['"]three/);
      expect(source).not.toMatch(/\b(window|document|HTMLElement|navigator)\b/);
      expect(source).not.toMatch(/\bMath\.random\s*\(/);
      expect(source).not.toMatch(/\b(Date\.now|performance\.now)\s*\(/);
    }
  });
});

describe('Outpost-04 Calibration Economy (src/sim/economy/outpost.ts)', () => {
  it('defines strictly increasing scrip cost curve across pips 0..14 -> 1..15', () => {
    const schedule = outpostCalibrationSchedule(1, 1);
    expect(schedule).toHaveLength(OUTPOST04_MAX_CALIBRATION);

    for (let i = 0; i < schedule.length; i++) {
      const entry = schedule[i];
      expect(entry?.fromPip).toBe(i);
      expect(entry?.toPip).toBe(i + 1);
      expect(entry?.scripCost).toBeGreaterThan(0);
      expect(entry?.statMultiplier).toBe(calibrationStatMultiplier(i + 1));
      if (i > 0) {
        const prev = schedule[i - 1];
        if (!entry || !prev) throw new Error('expected schedule entry');
        expect(entry.scripCost).toBeGreaterThan(prev.scripCost);
        expect(entry.cumulativeScripCost).toBeGreaterThan(prev.cumulativeScripCost);
      }
    }

    // Higher tier and higher item level cost strictly more scrip.
    expect(outpostCalibrationPipScripCost(0, 1, 2)).toBeGreaterThan(outpostCalibrationPipScripCost(0, 1, 1));
    expect(outpostCalibrationPipScripCost(0, 5, 1)).toBeGreaterThan(outpostCalibrationPipScripCost(0, 1, 1));
    // At max pip 15, upgrading further costs 0 / is disallowed.
    expect(outpostCalibrationPipScripCost(15, 1, 1)).toBe(0);
  });

  it('validates scrip balances and rejects invalid, negative, insufficient, or non-calibratable requests', () => {
    expect(validateScripBalance(100)).toEqual({ ok: true, scrip: 100 });
    expect(validateScripBalance(-1)).toEqual({ ok: false, reason: 'negative_scrip' });
    expect(validateScripBalance(Number.NaN)).toEqual({ ok: false, reason: 'invalid_scrip' });
    expect(validateScripBalance(Number.POSITIVE_INFINITY)).toEqual({ ok: false, reason: 'invalid_scrip' });

    const inv = emptyInv(10);
    const chest = makeOutpostRig(inv);
    const gem = makeGem(createRng(1), inv, 'lens', 1, 3);
    const brick = makePropBrick(createRng(1), inv, 1);
    inv.items.push(chest, gem, brick);

    // Insufficient scrip leaves state completely unchanged.
    const denied = calibrateItemAtOutpost(inv, chest.id, 1);
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe('insufficient_scrip');
    expect(inv.currencies.scrip).toBe(10);
    expect(chest.calibration).toBe(0);

    // Non-calibratable items (lens, prop brick) are rejected.
    inv.currencies.scrip = 10_000;
    expect(canAffordOutpostCalibration(inv.currencies, gem, 1).reason).toBe('not_calibratable');
    expect(canAffordOutpostCalibration(inv.currencies, brick, 1).reason).toBe('not_calibratable');

    // Missing item & invalid pip counts are rejected.
    expect(calibrateItemAtOutpost(inv, 9999, 1).reason).toBe('not_found');
    expect(calibrateItemAtOutpost(inv, chest.id, 0).reason).toBe('invalid_pip_count');
    expect(calibrateItemAtOutpost(inv, chest.id, 16).reason).toBe('max_calibration');
  });

  it('deterministically scales damage/armor/retention per pip across 0..15 and deducts exact scrip', () => {
    const inv = emptyInv(100_000);
    const chest = makeOutpostRig(inv);
    inv.items.push(chest);
    expect(equip(inv, chest.id)).toBe(true);

    const preview = previewOutpostCalibration(chest, 5);
    expect(preview.currentCalibration).toBe(0);
    expect(preview.targetCalibration).toBe(5);
    expect(preview.beforeMultiplier).toBe(1);
    expect(preview.afterMultiplier).toBe(1.3);
    expect(preview.scripCost).toBe(outpostCalibrationRangeScripCost(0, 5, chest.level, chest.tier));

    // Calibrate step-by-step from 0 -> 15 and verify deterministic +6% scaling per pip.
    let totalSpent = 0;
    const startingScrip = inv.currencies.scrip;
    const baseArmor = chest.stats.armor ?? 0;
    const baseRetention = chest.stats.retention ?? 0;

    for (let pip = 0; pip < OUTPOST04_MAX_CALIBRATION; pip++) {
      const expectedCost = outpostCalibrationPipScripCost(pip, chest.level, chest.tier);
      const res = calibrateItemAtOutpost(inv, chest.id, 1);
      expect(res.ok).toBe(true);
      expect(res.previousCalibration).toBe(pip);
      expect(res.newCalibration).toBe(pip + 1);
      expect(res.scripSpent).toBe(expectedCost);
      totalSpent += expectedCost;

      const expectedMult = Math.round((1 + 0.06 * (pip + 1)) * 10_000) / 10_000;
      expect(res.multiplier).toBe(expectedMult);
      expect(res.scaledStats.armor).toBeCloseTo(baseArmor * expectedMult, 4);
      expect(res.scaledStats.retention).toBeCloseTo(baseRetention * expectedMult, 4);
    }

    expect(chest.calibration).toBe(15);
    expect(inv.currencies.scrip).toBe(startingScrip - totalSpent);
    expect(scaleStatsForCalibration({ damage: 20, critPct: 10 }, 15)).toEqual({
      damage: 38,
      critPct: 10,
    });

    // Attempting pip 16 must fail cleanly with max_calibration.
    const overMax = calibrateItemAtOutpost(inv, chest.id, 1);
    expect(overMax.ok).toBe(false);
    expect(overMax.reason).toBe('max_calibration');
    expect(chest.calibration).toBe(15);

    // Multi-pip calibration equals cumulative single-pip cost.
    const invBatch = emptyInv(100_000);
    const chestBatch = makeOutpostRig(invBatch);
    invBatch.items.push(chestBatch);
    const batchRes = calibrateItemAtOutpost(invBatch, chestBatch.id, 15);
    expect(batchRes.ok).toBe(true);
    expect(batchRes.scripSpent).toBe(totalSpent);
    expect(batchRes.newCalibration).toBe(15);

    const econ = outpostItemEconomy(chest);
    expect(econ.sellScrip).toBe(chest.value);
    expect(econ.buyScrip).toBeGreaterThan(econ.sellScrip);
    expect(econ.scrapTape).toBeGreaterThan(0);
  });
});
