import { describe, expect, test } from 'vitest';
import { generateItem } from '../../../src/sim/items';
import { INVENTORY_CAPACITY } from '../../../src/sim/items/types';
import { CURRENCY_VACUUM_RADIUS, MANUAL_GEAR_PICKUP_RADIUS, spawnDrops } from '../../../src/sim/systems/loot';
import { Position } from '../../../src/sim/traits';
import { actions, inv, must, ofType, placePlayer, playerPos, refSim, run } from './helpers';

describe('Manual gear pickup (AUDIT-01)', () => {
  test('walking within 2.5m of a floor item drop does NOT auto-vacuum it, while currency does', () => {
    const sim = refSim();
    const i = inv(sim);
    const item = generateItem(sim.rng.loot, i, { level: 1, kind: 'boots', tier: 2 });
    const p = playerPos(sim);
    const startCount = i.items.length;
    const startScrip = i.currencies.scrip;

    const [itemDrop, scripDrop] = spawnDrops(sim, p.x, p.z, [
      { what: 'item', amount: 1, tier: 2, item },
      { what: 'scrip', amount: 12, tier: 0, item: null },
    ]);
    const itemPos = must(must(itemDrop).get(Position));
    // Place player right next to the item drop (well within CURRENCY_VACUUM_RADIUS = 2.5m).
    placePlayer(sim, itemPos.x + 0.2, itemPos.z);

    const log = run(sim, actions(), 40);

    expect(CURRENCY_VACUUM_RADIUS).toBe(2.5);
    expect(sim.world.has(must(itemDrop))).toBe(true);
    expect(i.items.length).toBe(startCount);
    expect(i.items.some((it) => it.id === item.id)).toBe(false);
    expect(ofType(log, 'pickup').filter((e) => e.ev.what === 'item')).toHaveLength(0);

    // Currency within 2.5m still auto-vacuums.
    expect(sim.world.has(must(scripDrop))).toBe(false);
    expect(i.currencies.scrip).toBe(startScrip + 12);
  });

  test('pickup_item command within range collects nearest item drop, destroys entity, and emits pickup event', () => {
    const sim = refSim();
    const i = inv(sim);
    const nearItem = generateItem(sim.rng.loot, i, { level: 1, kind: 'head', tier: 2 });
    const farItem = generateItem(sim.rng.loot, i, { level: 1, kind: 'chest', tier: 3 });
    const p = playerPos(sim);

    const [nearDrop] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: 2, item: nearItem }]);
    const [farDrop] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: 3, item: farItem }]);
    must(nearDrop).set(Position, { x: p.x + 1.0, z: p.z });
    must(farDrop).set(Position, { x: p.x + 2.0, z: p.z });

    const startCount = i.items.length;
    const log = run(sim, actions({ commands: [{ type: 'pickup_item' }] }), 1);

    expect(i.items.length).toBe(startCount + 1);
    expect(i.items.some((it) => it.id === nearItem.id)).toBe(true);
    expect(sim.world.has(must(nearDrop))).toBe(false);
    expect(sim.world.has(must(farDrop))).toBe(true);

    const pickups = ofType(log, 'pickup');
    expect(pickups).toHaveLength(1);
    expect(pickups[0]?.ev.what).toBe('item');
    expect(pickups[0]?.ev.item?.id).toBe(nearItem.id);
  });

  test('pickup_item command with explicit dropEntityId targets that specific drop within range', () => {
    const sim = refSim();
    const i = inv(sim);
    const nearItem = generateItem(sim.rng.loot, i, { level: 1, kind: 'head', tier: 1 });
    const targetItem = generateItem(sim.rng.loot, i, { level: 1, kind: 'boots', tier: 4 });
    const p = playerPos(sim);

    const [nearDrop] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: 1, item: nearItem }]);
    const [targetDrop] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: 4, item: targetItem }]);
    must(nearDrop).set(Position, { x: p.x + 0.5, z: p.z });
    must(targetDrop).set(Position, { x: p.x + 1.8, z: p.z });

    const log = run(
      sim,
      actions({ commands: [{ type: 'pickup_item', dropEntityId: must(targetDrop) as number }] }),
      1,
    );

    expect(sim.world.has(must(targetDrop))).toBe(false);
    expect(sim.world.has(must(nearDrop))).toBe(true);
    expect(i.items.some((it) => it.id === targetItem.id)).toBe(true);
    expect(ofType(log, 'pickup')[0]?.ev.item?.id).toBe(targetItem.id);
  });

  test('interact rising edge collects nearest floor item drop once even if held across steps', () => {
    const sim = refSim();
    const i = inv(sim);
    const itemA = generateItem(sim.rng.loot, i, { level: 1, kind: 'gloves', tier: 2 });
    const itemB = generateItem(sim.rng.loot, i, { level: 1, kind: 'boots', tier: 2 });
    const p = playerPos(sim);

    const [dropA] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: 2, item: itemA }]);
    const [dropB] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: 2, item: itemB }]);
    must(dropA).set(Position, { x: p.x + 0.8, z: p.z });
    must(dropB).set(Position, { x: p.x + 1.4, z: p.z });

    const startCount = i.items.length;

    // Holding interact for 5 steps should only trigger once on the rising edge.
    const holdLog = run(sim, actions({ interact: true }), 5);
    expect(i.items.length).toBe(startCount + 1);
    expect(sim.world.has(must(dropA))).toBe(false);
    expect(sim.world.has(must(dropB))).toBe(true);
    expect(ofType(holdLog, 'pickup')).toHaveLength(1);
    expect(ofType(holdLog, 'pickup')[0]?.ev.item?.id).toBe(itemA.id);

    // Releasing interact and pressing again collects the second drop.
    run(sim, actions({ interact: false }), 1);
    const secondLog = run(sim, actions({ interact: true }), 1);
    expect(i.items.length).toBe(startCount + 2);
    expect(sim.world.has(must(dropB))).toBe(false);
    expect(ofType(secondLog, 'pickup')).toHaveLength(1);
    expect(ofType(secondLog, 'pickup')[0]?.ev.item?.id).toBe(itemB.id);
  });

  test('out-of-range manual pickup (both command and interact) leaves the drop on the floor', () => {
    const sim = refSim();
    const i = inv(sim);
    const item = generateItem(sim.rng.loot, i, { level: 1, kind: 'chest', tier: 2 });
    const p = playerPos(sim);

    const [drop] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: 2, item }]);
    must(drop).set(Position, { x: p.x + MANUAL_GEAR_PICKUP_RADIUS + 0.5, z: p.z });

    const startCount = i.items.length;
    const cmdLog = run(sim, actions({ commands: [{ type: 'pickup_item' }] }), 1);
    const idCmdLog = run(
      sim,
      actions({ commands: [{ type: 'pickup_item', dropEntityId: must(drop) as number }] }),
      1,
    );
    const interactLog = run(sim, actions({ interact: true }), 1);

    expect(sim.world.has(must(drop))).toBe(true);
    expect(i.items.length).toBe(startCount);
    expect(ofType(cmdLog, 'pickup')).toHaveLength(0);
    expect(ofType(idCmdLog, 'pickup')).toHaveLength(0);
    expect(ofType(interactLog, 'pickup')).toHaveLength(0);
  });

  test('full inventory leaves the floor item drop intact and emits feedback bark', () => {
    const sim = refSim();
    const i = inv(sim);
    while (i.items.length < INVENTORY_CAPACITY) {
      i.items.push(generateItem(sim.rng.loot, i, { level: 1 }));
    }
    const item = generateItem(sim.rng.loot, i, { level: 1, kind: 'head', tier: 3 });
    const p = playerPos(sim);

    const [drop] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: 3, item }]);
    must(drop).set(Position, { x: p.x + 0.5, z: p.z });

    const cmdLog = run(sim, actions({ commands: [{ type: 'pickup_item' }] }), 1);
    expect(sim.world.has(must(drop))).toBe(true);
    expect(i.items.length).toBe(INVENTORY_CAPACITY);
    expect(ofType(cmdLog, 'pickup')).toHaveLength(0);
    expect(ofType(cmdLog, 'bark')).toHaveLength(1);
    expect(ofType(cmdLog, 'bark')[0]?.ev.line).toMatch(/inventory full/i);

    const interactLog = run(sim, actions({ interact: true }), 1);
    expect(sim.world.has(must(drop))).toBe(true);
    expect(i.items.length).toBe(INVENTORY_CAPACITY);
    expect(ofType(interactLog, 'pickup')).toHaveLength(0);
    expect(ofType(interactLog, 'bark')).toHaveLength(1);
  });
});
