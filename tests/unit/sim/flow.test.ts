import assert from 'node:assert/strict';
import { describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { damageEnemy, hurtPlayer } from '../../../src/sim/systems/combat';
import { Enemy, Health, Run, VendorStock } from '../../../src/sim/traits';
import {
  actions,
  hpOf,
  inv,
  makeSim,
  must,
  ofType,
  placePlayer,
  player,
  playerPos,
  run,
  runState,
} from './helpers';

function standAt(sim: ReturnType<typeof makeSim>, kind: string) {
  const st = sim.level.stations.find((s) => s.kind === kind);
  if (!st) throw new Error(`no ${kind} station`);
  // Next to the station, on walkable floor.
  for (const [dx, dz] of [
    [0, 1.2],
    [0, -1.2],
    [1.2, 0],
    [-1.2, 0],
    [0.9, 0.9],
    [-0.9, -0.9],
  ] as const) {
    const x = st.x + dx;
    const z = st.z + dz;
    const c = Math.floor(z) * sim.nav.w + Math.floor(x);
    if (sim.nav.walk[c] === 1) {
      placePlayer(sim, x, z);
      return;
    }
  }
  placePlayer(sim, st.x, st.z);
}

function killGuards(sim: ReturnType<typeof makeSim>) {
  for (const [e, ex] of [...sim.enemyExtra]) {
    if (ex.guard) damageEnemy(sim, e, 1e6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
  }
}

describe('Travel', () => {
  test('Travel builds the next level', () => {
    const sim = makeSim({ scene: 'hub' });
    standAt(sim, 'gate');
    const a = actions({ commands: [{ type: 'travel', to: 'tenement' }] });
    step(sim, a);
    expect(a.commands).toHaveLength(0);
    expect(runState(sim).scene).toBe('tenement');
    expect(sim.level.theme).toBe('tenement');
    const p = playerPos(sim);
    expect(p.x).toBeCloseTo(sim.level.start.x, 1);
    expect(p.z).toBeCloseTo(sim.level.start.z, 1);
    expect(sim.events[0]).toEqual({ type: 'level', scene: 'tenement', depth: 0 });
  });

  test('travel is refused away from the gate', () => {
    const sim = makeSim({ scene: 'hub' });
    placePlayer(sim, sim.level.start.x, sim.level.start.z);
    const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
    if (Math.hypot(gate.x - sim.level.start.x, gate.z - sim.level.start.z) < 2.5) return;
    step(sim, actions({ commands: [{ type: 'travel', to: 'foundry' }] }));
    expect(runState(sim).scene).toBe('hub');
  });

  test('Exit opens', () => {
    const sim = makeSim({ scene: 'tenement' });
    expect(sim.guards).toBeGreaterThan(0);
    assert(!runState(sim).exitOpen, 'should not hold: runState(sim).exitOpen');
    step(sim, actions());
    killGuards(sim);
    assert(runState(sim).exitOpen, 'the exit must stay closed while guards are alive');
    assert(
      sim.events.some((e) => e.type === 'exitOpen'),
      'clearing the guards must emit an exitOpen event',
    );
  });

  test.each([2, 10])('Stacks descend at depth %i without loading the finale', (depth) => {
    const sim = makeSim({ scene: 'stacks', depth });
    step(sim, actions());
    killGuards(sim);
    assert(runState(sim).exitOpen, 'the stack exit must open once the guards are killed');
    standAt(sim, 'exit');
    step(sim, actions({ interact: true }));
    expect(sim.level.tilesetId).not.toBe('wet_room_finale');
    expect(runState(sim).scene).toBe('stacks');
    expect(runState(sim).depth).toBe(depth + 1);
    expect(runState(sim).sectorsCleared).toBe(1);
    expect(runState(sim).bestDepth).toBe(depth + 1);
    expect(sim.events[0]?.type).toBe('level');
  });

  test('tenement exit leads to the foundry, foundry exit to the hub', () => {
    const sim = makeSim({ scene: 'tenement' });
    killGuards(sim);
    standAt(sim, 'exit');
    step(sim, actions({ interact: true }));
    expect(runState(sim).scene).toBe('foundry');
    killGuards(sim);
    standAt(sim, 'exit');
    step(sim, actions({ interact: true }));
    expect(runState(sim).scene).toBe('hub');
  });

  test('retreat to the hub is always allowed; an empty sector raises Friction', () => {
    const sim = makeSim({ scene: 'foundry' });
    const log = run(sim, actions({ commands: [{ type: 'travel', to: 'hub' }] }), 1);
    expect(runState(sim).scene).toBe('hub');
    expect(runState(sim).friction).toBe(15);
    expect(ofType(log, 'friction')[0]?.ev.reason).toBe('unscripted_exit');
  });
});

describe('Death and respawn', () => {
  test('Die and respawn', () => {
    const sim = makeSim({ scene: 'tenement' });
    inv(sim).currencies.scrip = 100;
    step(sim, actions());
    hurtPlayer(sim, 1e6, 0, 0, 0, null);
    expect(runState(sim).flow).toBe('dead');
    assert(
      sim.events.some((e) => e.type === 'playerDeath'),
      'dying must emit a playerDeath event',
    );
    run(sim, actions({ moveX: 1, attack: true }), 30);
    expect(runState(sim).flow).toBe('dead');
    step(sim, actions({ commands: [{ type: 'respawn' }] }));
    expect(runState(sim).scene).toBe('hub');
    expect(runState(sim).flow).toBe('playing');
    expect(runState(sim).deaths).toBe(1);
    const h = must(player(sim).get(Health));
    expect(h.hp).toBe(h.max);
    expect(inv(sim).currencies.scrip).toBe(100);
  });

  test('Restock after death', () => {
    const sim = makeSim({ scene: 'hub' });
    const before = JSON.stringify(
      must(sim.world.get(VendorStock)).merchant.map((s) => [s.item.base, s.price]),
    );
    hurtPlayer(sim, 1e6, 0, 0, 0, null);
    step(sim, actions({ commands: [{ type: 'respawn' }] }));
    const after = JSON.stringify(
      must(sim.world.get(VendorStock)).merchant.map((s) => [s.item.base, s.price]),
    );
    expect(after).not.toBe(before);
    expect(hpOf(player(sim))).toBeGreaterThan(0);
  });

  test('enemies stop attacking a dead player', () => {
    const sim = makeSim({ scene: 'stacks', depth: 3 });
    for (const e of sim.world.query(Enemy)) {
      const E = must(e.get(Enemy));
      e.set(Enemy, { ...E, awake: true, state: 'chase' });
    }
    hurtPlayer(sim, 1e6, 0, 0, 0, null);
    const log = run(sim, actions(), 120);
    expect(ofType(log, 'telegraph')).toHaveLength(0);
  });
});

describe('Saves', () => {
  test('Save round trip', () => {
    const sim = makeSim({ scene: 'hub' });
    inv(sim).currencies.scrip = 321;
    inv(sim).stims = 4;
    const r = must(sim.world.get(Run));
    sim.world.set(Run, {
      ...r,
      kills: 12,
      deaths: 3,
      sectorsCleared: 2,
      bestDepth: 4,
      compliance: 33.5,
      friction: 21,
    });
    const save = toSave(sim);
    const parsed = parseSave(JSON.parse(JSON.stringify(save)));
    expect(parsed).not.toBeNull();
    const loaded = createSim({ seed: 7, save: must(parsed) });
    try {
      const again = toSave(loaded);
      // Restocking the hub on load draws new item ids, so nextId may only grow.
      expect(again.inventory.nextId).toBeGreaterThanOrEqual(save.inventory.nextId);
      expect({ ...again, inventory: { ...again.inventory, nextId: 0 } }).toEqual({
        ...save,
        inventory: { ...save.inventory, nextId: 0 },
      });
      expect(must(loaded.world.get(Run)).kills).toBe(12);
    } finally {
      destroySim(loaded);
    }
  });

  test('Broken save is ignored', () => {
    const sim = makeSim({ scene: 'hub' });
    const save = JSON.parse(JSON.stringify(toSave(sim)));
    save.inventory.stims = 'many';
    expect(parseSave(save)).toBeNull();
    expect(parseSave({ v: 2 })).toBeNull();
    expect(parseSave(null)).toBeNull();
    const dup = JSON.parse(JSON.stringify(toSave(sim)));
    dup.inventory.nextId = 1;
    expect(parseSave(dup)).toBeNull();
    const fresh = makeSim({ scene: 'hub', save: parseSave(save) ?? undefined });
    expect(must(fresh.world.get(Run)).kills).toBe(0);
    expect(inv(fresh).equipped.weapon).not.toBeNull();
  });
});
