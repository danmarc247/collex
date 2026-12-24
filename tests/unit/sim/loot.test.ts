import assert from 'node:assert/strict';
import { describe, expect, test } from 'vitest';
import { generateItem, sheet } from '../../../src/sim/items';
import { INVENTORY_CAPACITY, MAX_STIMS } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { spawnDrops } from '../../../src/sim/systems/loot';
import { Drop, Health, Position } from '../../../src/sim/world/traits';
import { addBagKit } from '../fixtures/bagKit';
import { actions, inv, must, ofType, placePlayer, player, playerPos, refSim, run, spawn } from './helpers';

describe('Drops and pickup', () => {
  test('Kill drops loot', () => {
    const sim = refSim();
    const e = spawn(sim, 'standin', 12, 18, { elite: true });
    step(sim, actions());
    damageEnemy(sim, e, 1e6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    const drops = sim.events.filter((ev) => ev.type === 'drop');
    expect(drops.length).toBeGreaterThan(0);
    expect(sim.world.query(Drop).length).toBe(drops.length);
    assert(
      drops.some((d) => d.type === 'drop' && d.what === 'item'),
      'killing an elite must drop a loot item',
    );
  });

  test('Pickup', () => {
    const sim = refSim();
    const i = inv(sim);
    const item = generateItem(sim.rng.loot, i, { level: 1, kind: 'boots', tier: 2 });
    const p = playerPos(sim);
    const [d] = spawnDrops(sim, p.x + 3, p.z, [{ what: 'item', amount: 1, tier: 2, item }]);
    const dp = must(must(d).get(Position));
    const count = i.items.length;
    // Walk over it, then trigger manual gear pickup (gear is never auto-vacuumed).
    run(sim, actions({ moveTo: { x: dp.x, z: dp.z } }), 40);
    expect(i.items.length).toBe(count);
    const log = run(sim, actions({ commands: [{ type: 'pickup_item' }] }), 1);
    expect(i.items.length).toBe(count + 1);
    assert(
      i.items.some((it) => it.id === item.id),
      'picking up an item must add it to the bag',
    );
    assert(!sim.world.has(must(d)), 'should not hold: sim.world.has(must(d))');
    expect(ofType(log, 'pickup')[0]?.ev.item?.id).toBe(item.id);
  });

  test('manual Scrip waits for Interact without disabling Tape collection', () => {
    const sim = refSim();
    const p = playerPos(sim);
    const before = { ...inv(sim).currencies };
    spawnDrops(sim, p.x, p.z, [
      { what: 'scrip', amount: 9, tier: 0, item: null },
      { what: 'tape', amount: 3, tier: 0, item: null },
    ]);
    run(sim, actions({ autoPickupScrip: false }), 25);
    expect(inv(sim).currencies).toMatchObject({ scrip: before.scrip, tape: before.tape + 3 });
    step(sim, actions({ autoPickupScrip: false, interact: true }));
    expect(inv(sim).currencies.scrip).toBe(before.scrip + 9);
  });

  test('scrip is collected by the magnet', () => {
    const sim = refSim();
    const p = playerPos(sim);
    const scrip = inv(sim).currencies.scrip;
    const [d] = spawnDrops(sim, p.x, p.z, [{ what: 'scrip', amount: 9, tier: 0, item: null }]);
    const dp = must(must(d).get(Position));
    placePlayer(sim, dp.x + 1.4, dp.z);
    run(sim, actions(), 25);
    expect(inv(sim).currencies.scrip).toBe(scrip + 9);
  });

  test('Full inventory', () => {
    const sim = refSim();
    const i = inv(sim);
    while (i.items.length < INVENTORY_CAPACITY) i.items.push(generateItem(sim.rng.loot, i, { level: 1 }));
    const item = generateItem(sim.rng.loot, i, { level: 1, kind: 'head', tier: 1 });
    const p = playerPos(sim);
    const [d] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: 1, item }]);
    const log = run(sim, actions(), 60);
    assert(sim.world.has(must(d)), 'a dropped item must stay on the floor when the bag is full');
    expect(i.items.length).toBe(INVENTORY_CAPACITY);
    expect(ofType(log, 'pickup')).toHaveLength(0);
  });

  test('stims stay on the floor at the cap', () => {
    const sim = refSim();
    inv(sim).stims = MAX_STIMS;
    const p = playerPos(sim);
    const [d] = spawnDrops(sim, p.x, p.z, [{ what: 'stim', amount: 1, tier: 0, item: null }]);
    run(sim, actions(), 30);
    expect(inv(sim).stims).toBe(MAX_STIMS);
    assert(sim.world.has(must(d)), 'a stim must stay on the floor when the stim cap is reached');
  });

  test('a dropped item is not picked straight back up', () => {
    const sim = refSim();
    addBagKit(sim.rng.loot, inv(sim));
    const i = inv(sim);
    const it = must(i.items[0]);
    run(sim, actions({ commands: [{ type: 'drop', itemId: it.id }] }), 1);
    run(sim, actions(), 60);
    assert(!i.items.some((x) => x.id === it.id), 'should not hold: i.items.some((x) => x.id === it.id)');
    run(sim, actions({ moveX: 1 }), 30);
    run(sim, actions({ moveX: -1 }), 30);
    run(sim, actions(), 30);
    assert(!i.items.some((x) => x.id === it.id), 'walking back over a dropped item must not auto-vacuum it');
    run(sim, actions({ commands: [{ type: 'pickup_item' }] }), 1);
    assert(
      i.items.some((x) => x.id === it.id),
      'manual pickup on a dropped item must pick it up again',
    );
  });
});

describe('Equipment and stims', () => {
  test('Stats follow equipment', () => {
    const sim = refSim();
    const i = inv(sim);
    const chest = generateItem(sim.rng.loot, i, { level: 5, kind: 'chest', tier: 1 });
    chest.stats = { ...chest.stats, retention: (chest.stats.retention ?? 0) + 40 };
    i.items.push(chest);
    const before = sheet(i.equipped).retention ?? 0;
    const max0 = must(player(sim).get(Health)).max;
    const log = run(sim, actions({ commands: [{ type: 'equip', itemId: chest.id }] }), 1);
    expect(i.equipped.chest?.id).toBe(chest.id);
    const gain = (sheet(i.equipped).retention ?? 0) - before;
    expect(gain).toBeGreaterThanOrEqual(40);
    expect(must(player(sim).get(Health)).max).toBe(max0 + gain);
    expect(ofType(log, 'equip')).toHaveLength(1);
  });

  test('Use a stim', () => {
    const sim = refSim();
    const pe = player(sim);
    const h = must(pe.get(Health));
    pe.set(Health, { hp: h.max / 2, max: h.max });
    inv(sim).stims = 1;
    const log = run(sim, actions({ commands: [{ type: 'useStim' }] }), 1);
    expect(inv(sim).stims).toBe(0);
    expect(ofType(log, 'stim')).toHaveLength(1);
    run(sim, actions(), 60);
    expect(must(pe.get(Health)).hp).toBeGreaterThan(h.max / 2 + h.max * 0.4);
  });

  test('no stim at full health', () => {
    const sim = refSim();
    inv(sim).stims = 1;
    run(sim, actions({ commands: [{ type: 'useStim' }] }), 1);
    expect(inv(sim).stims).toBe(1);
  });
});
