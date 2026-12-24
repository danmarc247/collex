import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { restock, type StockShape } from '../../../src/sim/economy';
import { replaceDoubledBases } from '../../../src/sim/economy/distinctBases';
import { generateItem, type Item, starterInventory } from '../../../src/sim/items';
import { basesFor } from '../../../src/sim/items/bases';

const stockFor = (seed: number, deaths = 0, level = 9): StockShape => {
  const stock: StockShape = { merchant: [], gaffer: [], supervisor: [], gamblePrice: 0, stimPrice: 0 };
  restock(createRng(seed), stock, starterInventory(createRng(1)), { level, characterLevel: level, deaths });
  return stock;
};
const itemsOf = (stock: StockShape): Item[] => stock.merchant.map((e) => e.item);

describe('one offer per base at the merchant', () => {
  test('no base twice in 600 stocks, unless the slot has no other base left', () => {
    for (let seed = 1; seed <= 300; seed++) {
      for (const deaths of [0, 2]) {
        const items = itemsOf(stockFor(seed, deaths));
        const bases = new Set(items.map((i) => i.base));
        items.forEach((item, i) => {
          if (items.findIndex((o) => o.base === item.base) === i) return;
          const kind = item.kind as Parameters<typeof basesFor>[0];
          const free = basesFor(kind, null, false).filter((b) => !bases.has(b.id));
          expect(free, `seed ${seed}, deaths ${deaths}: ${item.base} twice`).toEqual([]);
        });
      }
    }
  });

  test('the same seed gives the same stock', () => {
    for (let seed = 1; seed <= 40; seed++) expect(stockFor(seed, 2)).toEqual(stockFor(seed, 2));
  });

  test('only the doubled slot changes, and it keeps id, slot, tier, level and calibration', () => {
    const rng = createRng(5);
    const inv = starterInventory(createRng(1));
    const boots = (base: string) => generateItem(rng, inv, { level: 8, tier: 2, kind: 'boots', base });
    const [a, b] = basesFor('boots', null, false).map((d) => d.id) as [string, string];
    const items = [boots(a), boots(b), { ...boots(a), calibration: 2 }];
    const before = structuredClone(items);
    const after = replaceDoubledBases(items);
    expect(after.slice(0, 2)).toEqual(before.slice(0, 2));
    const [old, fresh] = [before[2] as Item, after[2] as Item];
    const keep = ({ id, kind, tier, level, calibration }: Item) => ({ id, kind, tier, level, calibration });
    expect(keep(fresh)).toEqual(keep(old));
    expect([a, b]).not.toContain(fresh.base);
    expect(items, 'the input is not changed').toEqual(before);
  });

  test('a slot without another base keeps its item', () => {
    const rng = createRng(6);
    const inv = starterInventory(createRng(1));
    const all = basesFor('lanyard', null, false).map((d) =>
      generateItem(rng, inv, { level: 8, tier: 1, kind: 'lanyard', base: d.id }),
    );
    const items = [...all, { ...(all[0] as Item), id: 99 }];
    expect(replaceDoubledBases(items)).toEqual(items);
  });
});
