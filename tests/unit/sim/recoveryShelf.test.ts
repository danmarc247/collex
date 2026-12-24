import { expect, test } from 'vitest';
import { generateItem, INVENTORY_CAPACITY, type Tier } from '../../../src/sim/items';
import { parseSave, parseSaveWithDefaults, toSave } from '../../../src/sim/save';
import { respawn } from '../../../src/sim/systems/flowHub';
import { loadLevel } from '../../../src/sim/systems/flowState';
import { spawnDrops } from '../../../src/sim/systems/loot';
import { Drop, Run } from '../../../src/sim/world/traits';
import { actions, inv, makeSim, must, refSim, run, runState } from './helpers';

function leave(sim: ReturnType<typeof refSim>, tier: Tier = 4) {
  const item = generateItem(sim.rng.loot, inv(sim), { level: 1, kind: 'boots', tier });
  spawnDrops(sim, 1, 1, [{ what: 'item', amount: 1, tier, item }]);
  return item;
}
test('Item left behind retains rolls across floors and is free to take exactly once at the hub', () => {
  const sim = refSim();
  const item = structuredClone(leave(sim));
  loadLevel(sim, 'tenement', 1);
  expect(sim.events).toContainEqual({
    type: 'bark',
    speaker: 'K-04',
    line: '1 item sent to the recovery shelf in the outpost locker.',
  });
  const take = () => run(sim, actions({ commands: [{ type: 'recovery_take', itemId: item.id }] }), 1);
  take();
  expect(inv(sim).recovery).toEqual([item]);
  loadLevel(sim, 'hub', 0);
  const bag = inv(sim);
  const before = { ...bag.currencies };
  while (bag.items.length < INVENTORY_CAPACITY)
    bag.items.push(generateItem(sim.rng.loot, bag, { level: 1, kind: 'boots', tier: 1 }));
  take();
  expect(bag.recovery).toEqual([item]);
  bag.items.pop();
  take();
  take();
  expect(bag.items.filter((i) => i.id === item.id)).toEqual([item]);
  expect(bag.currencies).toEqual(before);
  expect(bag.recovery ?? []).toEqual([]);
});
test('Shelf full evicts the lowest tier, then the oldest tied item', () => {
  const sim = refSim();
  const kept = Array.from({ length: 11 }, () => leave(sim));
  leave(sim, 3);
  loadLevel(sim, 'tenement', 1);
  kept.push(leave(sim));
  loadLevel(sim, 'reference', 1);
  expect(inv(sim).recovery).toEqual(kept);
  const newest = leave(sim);
  loadLevel(sim, 'hub', 0);
  expect(inv(sim).recovery).toEqual([...kept.slice(1), newest]);
});
test('Common items stay off the shelf and tier 3 qualifies', () => {
  const sim = refSim();
  leave(sim, 1);
  leave(sim, 2);
  const rare = leave(sim, 3);
  loadLevel(sim, 'hub', 0);
  expect(inv(sim).recovery).toEqual([rare]);
});
test('Game closed saves ground loot once without taking it from the live floor', () => {
  const sim = refSim();
  const item = leave(sim);
  const raw = JSON.parse(JSON.stringify(toSave(sim)));
  expect(toSave(sim).inventory.recovery).toEqual([item]);
  expect(inv(sim).recovery).toBeUndefined();
  expect(sim.world.query(Drop)).toHaveLength(1);
  const loaded = makeSim({ scene: 'hub', save: must(parseSave(raw)) });
  expect(inv(loaded).recovery).toEqual([item]);
  expect(loaded.world.query(Drop)).toHaveLength(0);
  expect(must(parseSaveWithDefaults(toSave(loaded))).inventory.recovery?.map((i) => i.id)).toEqual([item.id]);
  raw.inventory.items.push(item);
  expect(parseSave(raw)).toBeNull();
});
test('New character has no shelf items from another character', () => {
  const sim = refSim();
  leave(sim);
  loadLevel(sim, 'hub', 0);
  const loaded = makeSim({ scene: 'hub', save: must(parseSave(toSave(sim))) });
  expect(inv(loaded).recovery).toHaveLength(1);
  expect(inv(makeSim({ scene: 'hub' })).recovery ?? []).toEqual([]);
});
test('death excludes the current floor from saves and respawn but preserves prior loot', () => {
  const sim = refSim();
  const prior = leave(sim);
  loadLevel(sim, 'tenement', 1);
  leave(sim);
  sim.world.set(Run, { ...runState(sim), flow: 'dead' });
  expect(toSave(sim).inventory.recovery).toEqual([prior]);
  expect(respawn(sim)).toBe(true);
  expect(inv(sim).recovery).toEqual([prior]);
});
