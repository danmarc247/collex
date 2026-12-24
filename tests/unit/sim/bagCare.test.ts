import { expect, test } from 'vitest';
import { generateItem, INVENTORY_CAPACITY, type Tier } from '../../../src/sim/items';
import { toSave } from '../../../src/sim/save';
import { loadLevel, vendorStock } from '../../../src/sim/systems/flowState';
import type { Command } from '../../../src/sim/world/actions';
import { actions, inv, makeSim, must, placePlayer, run } from './helpers';

function shop() {
  const sim = makeSim({ scene: 'hub' });
  const bag = inv(sim);
  const stand = () => {
    const m = must(sim.level.stations.find((s) => s.kind === 'merchant'));
    placePlayer(sim, m.x, m.z);
  };
  stand();
  const add = (tier: Tier = 1) => {
    const item = generateItem(sim.rng.loot, bag, { tier, level: 1, kind: 'boots' });
    bag.items.push(item);
    return item;
  };
  const send = (...commands: Command[]) => run(sim, actions({ commands }), 1);
  return { sim, bag, add, send, stand };
}
test('Mark up to tier 2 skips locked and equipped gear and clearing removes all marks', () => {
  const { bag, add, send } = shop();
  const items = [add(), add(2), add(3), add()];
  must(items[3]).locked = true;
  const worn = must(bag.equipped.weapon);
  send({ type: 'mark_junk', through: 2 });
  expect(items.map((i) => !!i.junk)).toEqual([true, true, false, false]);
  expect(worn.junk).toBeFalsy();
  send({ type: 'clear_junk' });
  expect(items.every((i) => !i.junk)).toBe(true);
});
test('Sold by mistake returns the identical rolls for exactly the 40 Scrip received, once', () => {
  const { sim, bag, add, send, stand } = shop();
  const item = add(4);
  item.value = 40;
  const before = structuredClone(item);
  const initial = bag.currencies.scrip;
  send({ type: 'sell', itemId: item.id });
  expect(bag.currencies.scrip).toBe(initial + 40);
  expect(bag.items).not.toContainEqual(before);
  loadLevel(sim, 'tenement', 1);
  const buy = { type: 'buyback', itemId: item.id } as const;
  send(buy);
  expect(bag.items).not.toContainEqual(before);
  loadLevel(sim, 'hub', 0);
  stand();
  send(buy, buy);
  expect(bag.items.filter((i) => i.id === item.id)).toEqual([before]);
  expect(bag.currencies.scrip).toBe(initial);
});
test('merchant keeps ten sales for this session only, excluding salvage', () => {
  const { sim, add, send } = shop();
  const sold = Array.from({ length: 11 }, () => add());
  for (const item of sold) send({ type: 'sell', itemId: item.id });
  const junk = add();
  junk.junk = true;
  send({ type: 'salvage_junk' });
  expect(vendorStock(sim).buyback?.map((e) => e.item.id)).toEqual(
    sold
      .slice(1)
      .reverse()
      .map((i) => i.id),
  );
  const fresh = makeSim({ scene: 'hub', save: toSave(sim) });
  expect(vendorStock(fresh).buyback ?? []).toEqual([]);
});
test('insufficient funds and a full bag preserve buyback stock', () => {
  const { sim, bag, add, send } = shop();
  const item = add();
  send({ type: 'sell', itemId: item.id });
  const buy = { type: 'buyback', itemId: item.id } as const;
  bag.currencies.scrip = 0;
  send(buy);
  expect(vendorStock(sim).buyback).toHaveLength(1);
  bag.currencies.scrip = item.value;
  while (bag.items.length < INVENTORY_CAPACITY) add();
  send(buy);
  expect(vendorStock(sim).buyback).toHaveLength(1);
  expect(bag.currencies.scrip).toBe(item.value);
});
