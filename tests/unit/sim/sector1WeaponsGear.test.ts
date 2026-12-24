import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { calibrationStatMultiplier, outpostItemEconomy } from '../../../src/sim/economy/outpost';
import { computeValue } from '../../../src/sim/items/stats';
import type { InventoryState, Item } from '../../../src/sim/items/types';

function emptyInv(): InventoryState {
  return {
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    stims: 2,
    currencies: { scrip: 0, tape: 0, redactions: 0 },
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
  it('scales calibrated stats by 6% per pip and prices the item for sale and scrap', () => {
    expect(calibrationStatMultiplier(5)).toBe(1.3);
    expect(calibrationStatMultiplier(15)).toBe(1.9);

    const chest = makeOutpostRig(emptyInv());
    const econ = outpostItemEconomy(chest);
    expect(econ.sellScrip).toBe(chest.value);
    expect(econ.buyScrip).toBeGreaterThan(econ.sellScrip);
    expect(econ.scrapTape).toBeGreaterThan(0);
  });
});
