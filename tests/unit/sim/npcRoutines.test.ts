import { expect, test } from 'vitest';
import { blockAt, move, shiftStep } from '../../../src/sim/npc/routines';
import { walkableLine } from '../../../src/sim/route';
import { npcStep } from '../../../src/sim/systems/npcs';
import { Body, Health, Npc, Position, VendorStock } from '../../../src/sim/traits';
import { actions, inv, makeSim, must, placePlayer, player, run } from './helpers';

function setup(seed = 7, depth = 0) {
  const sim = makeSim({ scene: 'hub', seed, depth });
  const runtime = must(sim.npcs);
  const hub = must(runtime.hub);
  const op = must(hub.operators[0]);
  const plan = must(op.route);
  const stall = must(sim.level.stations.find((s) => s.kind === 'merchant'));
  const advance = (n: number, panel?: 'merchant') => {
    for (let i = 0; i < n; i++) npcStep(sim, panel);
  };
  const distance = () => Math.hypot(op.x - plan.home.x, op.z - plan.home.z);
  return { sim, runtime, hub, op, plan, advance, stall, distance };
}
test('shift wraps and selects all operator blocks', () => {
  expect(shiftStep(22800)).toBe(1200);
  expect(
    [0, 8999, 9000, 10799, 10800, 17999, 18000, 19799, 19800, 21599, 21600].map((t) =>
      blockAt('quartermaster', t),
    ),
  ).toEqual([
    'console',
    'console',
    'walk',
    'walk',
    'console',
    'console',
    'break',
    'break',
    'console',
    'console',
    'console',
  ]);
  expect(blockAt('optics_tech', 10800)).toBe('walk');
  expect(blockAt('telemetry_archivist', 18000)).toBe('walk');
  expect(blockAt('telemetry_archivist', 19800)).toBe('break');
});
test('all route legs and return paths on all five hub grids are walkable', () => {
  for (let depth = 0; depth < 5; depth++) {
    const { hub, sim, runtime } = setup(5, depth);
    for (const op of hub.operators) {
      const { home, walk, rest } = must(op.route);
      let prev = home;
      for (const p of [...walk, rest]) {
        expect(Math.hypot(home.x - p.x, home.z - p.z)).toBeLessThanOrEqual(6);
        expect(walkableLine(sim.nav, prev, p)).toBe(true);
        expect(walkableLine(sim.nav, p, home)).toBe(true);
        prev = p;
      }
    }
    for (const crew of runtime.crew) {
      let prev = must(crew.path.at(-1));
      for (const p of crew.path) {
        expect(walkableLine(sim.nav, prev, p)).toBe(true);
        prev = p;
      }
    }
  }
});
test('walk takes 172 steps over four metres and caps yaw change', () => {
  const actor = { x: 0, z: 0, facingYaw: 0 };
  for (let i = 1; i <= 172; i++) {
    const before = actor.facingYaw;
    expect(move(actor, { x: 4, z: 0 })).toBe(i === 172);
    expect(Math.abs(before - actor.facingYaw)).toBeLessThanOrEqual(0.100001);
  }
  expect(actor.x).toBe(4);
});
test('walk at 9500, break at 18500 and wrap home', () => {
  const { hub, sim, advance, op, plan, distance } = setup();
  placePlayer(sim, op.x + 20, op.z);
  advance(9500);
  expect(hub.tick).toBe(9500);
  expect(distance()).toBeCloseTo(5);
  advance(9000);
  expect(op.x).toBe(plan.rest.x);
  expect(op.z).toBe(plan.rest.z);
  expect(op.state).not.toBe('barking');
  advance(3100);
  expect(distance()).toBe(0);
});
test('station range and open panel inhibit the walk, returning player recalls the vendor', () => {
  const { hub, sim, advance, stall, distance } = setup();
  hub.tick = 8998;
  placePlayer(sim, stall.x + 5, stall.z);
  advance(80);
  expect(distance()).toBe(0);
  placePlayer(sim, stall.x + 20, stall.z);
  advance(62, 'merchant');
  expect(distance()).toBe(0);
  advance(59);
  expect(distance()).toBe(0);
  advance(1);
  expect(distance()).toBeGreaterThan(0);
  advance(220);
  expect(distance()).toBeCloseTo(5);
  placePlayer(sim, stall.x + 5, stall.z);
  advance(1);
  expect(distance()).toBeLessThan(5);
  advance(214);
  expect(distance()).toBe(0);
});
test('merchant still sells from the stall while the operator is on the crates route', () => {
  const { hub, sim, advance, stall, distance } = setup();
  placePlayer(sim, stall.x + 20, stall.z);
  hub.tick = 8999;
  advance(500);
  placePlayer(sim, stall.x, stall.z);
  run(sim, actions({ interact: true, openStation: 'merchant' }), 1);
  expect(distance()).toBeGreaterThan(4);
  const stock = must(sim.world.get(VendorStock));
  const entry = must(stock.merchant[0]);
  inv(sim).currencies.scrip = entry.price;
  run(
    sim,
    actions({ openStation: 'merchant', commands: [{ type: 'buy', station: 'merchant', index: 0 }] }),
    1,
  );
  expect(inv(sim).items.some((i) => i.id === entry.item.id)).toBe(true);
  expect(inv(sim).currencies.scrip).toBe(0);
});
test.each([3, 4, 5])('seed %i chooses crew count and noncombat bodies', (seed) => {
  const { sim, runtime } = setup(seed);
  expect(runtime.crew).toHaveLength(2 + (seed % 3));
  expect(sim.world.query(Npc).length).toBe(5 + (seed % 3));
  for (const e of sim.world.query(Npc)) {
    expect(e.has(Health)).toBe(false);
    expect(e.has(Body)).toBe(false);
  }
});
test('courier returns continuously, cowers exactly 120 steps, then resumes', () => {
  const { runtime, advance } = setup();
  const crew = must(runtime.crew.find((c) => c.role === 'courier'));
  const start = must(crew.path[0]);
  const boom = { type: 'explosion' as const, x: crew.x + 8, z: crew.z, radius: 1 };
  runtime.sounds.push(boom);
  advance(30);
  runtime.sounds.push(boom);
  advance(90);
  expect(crew.state).toBe('cower');
  expect(crew.x).toBe(start.x);
  expect(crew.z).toBe(start.z);
  let loop = false;
  for (let i = 0; i < 1200; i++) {
    const { x, z, cursor } = crew;
    advance(1);
    expect(Math.hypot(crew.x - x, crew.z - z)).toBeLessThanOrEqual(1.4 / 60 + 1e-8);
    if (cursor === 0 && crew.cursor === 1) {
      loop = true;
      break;
    }
  }
  expect(loop).toBe(true);
  expect(Math.hypot(crew.x - start.x, crew.z - start.z)).toBeLessThan(0.3);
});
test('walking through a crew member costs no speed', () => {
  const a = setup(),
    b = setup();
  const actor = must(a.runtime.crew[0]);
  actor.x = a.sim.level.start.x + 1;
  actor.z = a.sim.level.start.z;
  actor.sense.startle = 60;
  run(a.sim, actions({ moveX: 1 }), 30);
  run(b.sim, actions({ moveX: 1 }), 30);
  const pos = must(player(a.sim).get(Position));
  expect(pos.x).toBeGreaterThan(actor.x);
  expect(pos).toEqual(player(b.sim).get(Position));
});
test('median NPC time over 3600 steps with four crew stays under 0.3 ms', () => {
  const { advance, runtime } = setup(5);
  expect(runtime.crew).toHaveLength(4);
  const samples = new Float64Array(3600);
  for (let i = 0; i < samples.length; i++) {
    const start = performance.now();
    advance(1);
    samples[i] = performance.now() - start;
  }
  samples.sort();
  expect(samples[1800]).toBeLessThan(0.3);
});
test('a returning vendor turns to a shot while continuing home', () => {
  const { hub, sim, advance, stall, distance, runtime, op } = setup();
  placePlayer(sim, stall.x + 20, stall.z);
  hub.tick = 8999;
  advance(500);
  placePlayer(sim, stall.x, stall.z);
  advance(60);
  expect(op.facingYaw).toBeCloseTo(-Math.PI / 2);
  const before = distance();
  const shotX = op.x;
  runtime.sounds.push({ type: 'shot', entity: 1, weapon: 'rifle', angle: 0, x: op.x, z: op.z + 3 });
  advance(18);
  expect(distance()).toBeLessThan(before);
  expect(op.sense?.startle).toBeGreaterThan(0);
  expect(op.facingYaw).toBeCloseTo(Math.atan2(shotX - op.x, 3), 5);
});
