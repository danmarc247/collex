import { describe, expect, test } from 'vitest';
import type { EnemyKind } from '../../../src/shared';
import { createRng } from '../../../src/sim/core';
import { applyEconomyCommand, type EconomyCtx, restock, type StockShape } from '../../../src/sim/economy';
import {
  computeDynamicRarityDistribution,
  maxEligibleTierForLevel,
} from '../../../src/sim/items/dynamicRarityScaling';
import { generateItem, rollDrops, starterInventory, type Tier } from '../../../src/sim/items/index';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { killEnemy, spawnEnemy } from '../../../src/sim/systems/combat';
import { rollSector2Drops } from '../../../src/sim/systems/loot';
import { Drop, Run } from '../../../src/sim/world/traits';
import { actions, inv, makeSim, must, runState } from './helpers';

/** The first level at which each ceiling holds. */
const LEVEL_OF_CEILING: Record<Tier, number> = { 1: 1, 2: 3, 3: 6, 4: 12, 5: 18, 6: 25 };

type TestSim = ReturnType<typeof makeSim>;

function setLevel(sim: TestSim, level: number): void {
  const r = runState(sim);
  r.level = level;
  sim.world.set(Run, r);
}

function droppedTiers(kind: EnemyKind, elite: boolean, level: number, characterLevel: number, n: number) {
  const rng = createRng(7);
  const inv = starterInventory(createRng(7));
  const tiers: number[] = [];
  for (let i = 0; i < n || tiers.length < n; i++) {
    const rolls = rollDrops(rng, inv, {
      enemyKind: kind,
      elite,
      level,
      characterLevel,
      friction: 100,
      compliance: 100,
      scripPct: 0,
    });
    for (const roll of rolls) if (roll.item) tiers.push(roll.item.tier);
  }
  return tiers;
}

const emptyStock = (): StockShape => ({
  merchant: [],
  gaffer: [],
  supervisor: [],
  gamblePrice: 0,
  stimPrice: 0,
});

function pulls(characterLevel: number, n: number, friction = 100): number[] {
  const rng = createRng(11);
  const ctx: EconomyCtx = {
    inv: starterInventory(rng),
    stock: emptyStock(),
    rng,
    near: 'vending',
    events: [],
    level: 30,
    characterLevel,
    friction,
  };
  const tiers: number[] = [];
  for (let i = 0; i < n; i++) {
    ctx.inv.items.length = 0;
    applyEconomyCommand({ type: 'gamble' }, ctx);
    const item = ctx.inv.items[0];
    if (item && item.kind !== 'prop') tiers.push(item.tier);
  }
  return tiers;
}

function foundryTiers(characterLevel: number, archetypeId: string, boss: boolean, elite: boolean, n = 60) {
  const sim = makeSim({ seed: 7, scene: 'foundry' });
  setLevel(sim, characterLevel);
  const tiers: number[] = [];
  for (let i = 0; i < n; i++) {
    const rolls = rollSector2Drops(sim, {
      meta: {
        entity: 0,
        zoneId: 'amber_dew',
        archetypeId,
        isBoss: boss,
        isCapstone: archetypeId === 'cobalt_leviathan',
        affixes: [],
        act2Affixes: [],
        spawnLevel: 12,
      } as Parameters<typeof rollSector2Drops>[1]['meta'],
      elite,
      level: 12,
      friction: 100,
    });
    for (const roll of rolls) if (roll.item) tiers.push(roll.item.tier);
  }
  return tiers;
}

describe('One rarity ceiling for every item source', () => {
  test('Ceiling by character level', () => {
    const levels = [1, 2, 3, 5, 6, 11, 12, 17, 18, 24, 25, 30];
    expect(levels.map(maxEligibleTierForLevel)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
  });

  test('Enemy level does not raise the ceiling', () => {
    expect(Math.max(...droppedTiers('enforcer', true, 3, 1, 2000))).toBe(1);
    expect(Math.max(...droppedTiers('enforcer', true, 30, 5, 2000))).toBe(2);
  });

  test('A real kill reads the level of the character, not of the enemy', () => {
    const sim = makeSim({ seed: 7, scene: 'tenement' });
    const { x, z } = sim.level.start;
    for (let i = 0; i < 60; i++) {
      setLevel(sim, 1); // the experience of a level 30 enemy raises it
      killEnemy(sim, spawnEnemy(sim, 'enforcer', x + 2, z, { pack: 900 + i, elite: true, level: 30 }), false);
    }
    const tiers = [...sim.world.query(Drop)].map((e) => e.get(Drop)).filter((d) => d?.what === 'item');
    expect(tiers.length).toBeGreaterThan(30);
    expect(new Set(tiers.map((d) => d?.tier))).toEqual(new Set([1]));
  });

  test('Entering a later sector early gives no better loot', () => {
    const tiers = [
      ...foundryTiers(1, 'foundry_smelter', false, false, 300),
      ...foundryTiers(1, 'foundry_smelter', false, true),
      ...foundryTiers(1, 'monolith_arbiter', true, true),
      ...foundryTiers(1, 'cobalt_leviathan', true, true),
    ];
    expect(tiers.length).toBeGreaterThan(300);
    expect(new Set(tiers)).toEqual(new Set([1]));
  });

  test('Foundry loot at the level of the Foundry is mostly Common and never above the ceiling', () => {
    const tiers = foundryTiers(9, 'foundry_smelter', false, true, 600);
    const better = tiers.filter((t) => t > 1).length / tiers.length;
    const curve =
      1 - computeDynamicRarityDistribution({ characterLevel: 9, source: 'elite', friction: 100 })[1];
    expect(Math.max(...tiers)).toBeLessThanOrEqual(3);
    expect(Math.abs(better - curve)).toBeLessThan(0.06);
  });
});

describe('Common-only opening', () => {
  test('Early drops are Common', () => {
    for (const level of [1, 2]) {
      expect(new Set(droppedTiers('standin', false, 3, level, 2000))).toEqual(new Set([1]));
      expect(new Set(droppedTiers('enforcer', true, 3, level, 2000))).toEqual(new Set([1]));
      expect(new Set(droppedTiers('understudy', true, 3, level, 2000))).toEqual(new Set([1]));
    }
  });

  test('First shop visit is Common', () => {
    for (let seed = 0; seed < 200; seed++) {
      const rng = createRng(seed);
      const stock = emptyStock();
      restock(rng, stock, starterInventory(rng), { level: 3, characterLevel: 1, deaths: 0 });
      expect(stock.merchant.every((e) => e.item.tier === 1)).toBe(true);
    }
    expect(new Set(pulls(1, 200))).toEqual(new Set([1]));
  });
});

describe('Slow rise after an unlock', () => {
  test('First Uncommon items are rare', () => {
    for (const [source, share] of [
      ['mob', 0.012],
      ['elite', 0.0192],
      ['boss', 0.0336],
    ] as const) {
      const shares = computeDynamicRarityDistribution({ characterLevel: 3, source });
      expect(shares[2]).toBeCloseTo(share, 9);
      expect([shares[3], shares[4], shares[5], shares[6]]).toEqual([0, 0, 0, 0]);
    }
  });

  test('Shares never fall with level', () => {
    for (const source of ['mob', 'elite', 'boss'] as const) {
      let common = 1;
      for (let level = 1; level <= 30; level++) {
        const next = computeDynamicRarityDistribution({ characterLevel: level, source })[1];
        expect(next).toBeLessThanOrEqual(common + 1e-12);
        common = next;
      }
    }
  });
});

describe('Vendor Restock and Gamble Tier Gating', () => {
  test('Shops follow the ceiling', () => {
    for (const ceiling of [1, 2, 3] as const) {
      for (let seed = 0; seed < 60; seed++) {
        const rng = createRng(seed);
        const stock = emptyStock();
        const characterLevel = LEVEL_OF_CEILING[ceiling];
        restock(rng, stock, starterInventory(rng), { level: 10, characterLevel, deaths: 0 });
        const all = [...stock.merchant, ...stock.gaffer, ...stock.supervisor];
        expect(Math.max(...all.map((e) => e.item.tier))).toBeLessThanOrEqual(ceiling);
        expect(stock.gaffer.length > 0).toBe(ceiling === 3);
        expect(stock.supervisor.length > 0).toBe(ceiling === 3);
      }
    }
  });

  test('Vending gamble cannot roll locked tiers', () => {
    for (const ceiling of [1, 2, 3, 4, 5] as const) {
      const tiers = pulls(LEVEL_OF_CEILING[ceiling], 1000);
      expect(Math.max(...tiers)).toBe(ceiling);
      expect(Math.min(...tiers)).toBe(Math.min(2, ceiling));
    }
  });
});

describe('Outpost II furnace', () => {
  test('Reforge stops at the ceiling', () => {
    const sim = makeSim({ seed: 41, scene: 'hub', depth: 1 });
    const foundry = must(sim.outpostServices).hubs.hub_foundry;
    foundry.unlocked = true;
    foundry.standingTier = 3;
    const bag = inv(sim);
    bag.currencies.scrip = 2000;
    bag.currencies.tape = 100;
    const item = generateItem(sim.rng.loot, bag, { level: 3, tier: 1, kind: 'head' });
    bag.items.push(item);
    const reforge = () =>
      step(
        sim,
        actions({
          commands: [
            {
              type: 'outpost_craft',
              hubId: 'hub_foundry',
              request: { recipeId: 'foundry_smelt_reforge', itemId: item.id },
            },
          ],
        }),
      );

    setLevel(sim, 2);
    const before = structuredClone({ item, currencies: bag.currencies });
    reforge();
    expect({ item, currencies: bag.currencies }).toEqual(before);
    expect(sim.events.some((e) => e.type === 'outpost_service' && e.action === 'denied')).toBe(true);

    setLevel(sim, 3);
    reforge();
    expect(item.tier).toBe(2);
    expect(bag.currencies.scrip).toBeLessThan(before.currencies.scrip);

    const spent = structuredClone({ item, currencies: bag.currencies });
    reforge();
    expect({ item, currencies: bag.currencies }).toEqual(spent);
  });
});

describe('Older saves', () => {
  test('Old saves keep their items', () => {
    const sim = makeSim({ seed: 7, scene: 'hub' });
    const item = generateItem(sim.rng.loot, inv(sim), { level: 1, tier: 3, kind: 'head' });
    inv(sim).items.push(item);
    const loaded = makeSim({ seed: 7, save: must(parseSave(toSave(sim))) });
    expect(runState(loaded).level).toBe(1);
    expect(inv(loaded).items.find((it) => it.id === item.id)?.tier).toBe(3);
  });
});
