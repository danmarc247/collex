import type { Entity } from 'koota';
import { afterEach, describe, expect, test } from 'vitest';
import { worldToHex } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { levelRoute, Tile } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { readDamageHistory } from '../../../src/sim/systems/damageHistory';
import { getWorldFloorHazardsState } from '../../../src/sim/systems/floorHazardState';
import { coolantPoolsOf, coolantSlow, strikeHazardsInArc } from '../../../src/sim/systems/hazardStrikes';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { damagePropsInArc } from '../../../src/sim/systems/props';
import { HAZARD_TUNING } from '../../../src/sim/systems/trapsAndDestructibles';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Position, Projectile, Run, Velocity } from '../../../src/sim/world/traits';

let sim: SimInternal;
afterEach(() => destroySim(sim));

/** A foundry floor without enemies; `at` puts the player somewhere. */
function start(seed = 7, scene: 'foundry' | 'stacks' = 'foundry') {
  sim = createSim({ seed, scene }) as SimInternal;
  step(sim, noActions());
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const state = getWorldFloorHazardsState(sim);
  if (!state) throw new Error('no hazards');
  // Only the hazard under test may act.
  state.pressureVents.length = 0;
  state.arcPylons.length = 0;
  const [canister] = state.slagCanisters;
  const [pipe] = state.coolantConduits;
  if (!canister || !pipe) throw new Error('no canister or pipe');
  return { state, canister, pipe };
}
const player = () => sim.player as Entity;
const at = (x: number, z: number) => player().set(Position, { x, z });
/** Steps until the fuse of a canister that was just broken has burned down. */
const burnFuse = () => {
  for (let i = 0; i < HAZARD_TUNING.slag.fuseSteps; i++) step(sim, noActions());
};
const hp = (e: Entity) => e.get(Health)?.hp ?? 0;

describe('slag canisters', () => {
  test('a swing at a canister blows it up, hurts enemies and the player nearby, and is heard', () => {
    const { canister } = start();
    at(canister.x, canister.z);
    step(sim, noActions());
    const enemy = spawnEnemy(sim, 'standin', canister.x + 1, canister.z, { pack: 0, elite: false, level: 1 });
    const before = [hp(enemy), hp(player())];
    strikeHazardsInArc(sim, canister.x, canister.z, 0, Math.PI * 2, 2, 1e4);
    burnFuse();
    expect(canister.detonated).toBe(true);
    expect(sim.events).toContainEqual(
      expect.objectContaining({ type: 'explosion', x: canister.x, z: canister.z, contained: true }),
    );
    expect(sim.world.has(enemy) ? hp(enemy) : 0).toBeLessThan(before[0] as number);
    expect(hp(player())).toBeLessThan(before[1] as number);
    expect(readDamageHistory(sim)).toContainEqual(
      expect.objectContaining({ kind: 'explosion', source: { id: 'slag' } }),
    );
  });

  test('a canister out of reach or behind the swing stays whole', () => {
    const { canister } = start();
    strikeHazardsInArc(sim, canister.x, canister.z - 5, 0, Math.PI * 2, 2, 1e4);
    strikeHazardsInArc(sim, canister.x, canister.z - 1, Math.PI, 1, 2, 1e4);
    expect(canister.hp).toBe(canister.maxHp);
    strikeHazardsInArc(sim, canister.x, canister.z - 1, 0, 1, 2, 1);
    expect(canister.hp).toBe(canister.maxHp - 1);
  });

  test('A canister warns before it blows up: at least 30 steps, and more hits do not hurry it', () => {
    const { canister } = start();
    at(canister.x, canister.z);
    strikeHazardsInArc(sim, canister.x, canister.z, 0, Math.PI * 2, 2, 1e4);
    const before = hp(player());
    for (let i = 0; i < 30; i++) {
      strikeHazardsInArc(sim, canister.x, canister.z, 0, Math.PI * 2, 2, 1e4);
      step(sim, noActions());
      expect(canister.detonated).toBe(false);
    }
    expect(hp(player())).toBe(before);
    burnFuse();
    expect(canister.detonated).toBe(true);
  });

  test.each([
    ['foundry', 1],
    ['foundry', 15],
    ['foundry', 30],
    ['stacks', 1],
    ['stacks', 15],
    ['stacks', 30],
  ] as const)('A blast takes at most 35 percent of the maximum health: %s, level %i', (scene, level) => {
    const { canister } = start(7, scene);
    for (let i = 0; i < 60 && (sim.world.get(Run)?.level ?? 0) < level; i++) {
      step(sim, { ...noActions(), commands: [{ type: 'level_up', levels: 1 }] });
    }
    expect(sim.world.get(Run)?.level).toBe(level);
    player().set(Health, { hp: 1e6, max: player().get(Health)?.max ?? 0 });
    at(canister.x, canister.z);
    strikeHazardsInArc(sim, canister.x, canister.z, 0, Math.PI * 2, 2, 1e4);
    let hit = 0;
    for (let i = 0; i < HAZARD_TUNING.slag.fuseSteps; i++) {
      step(sim, noActions());
      for (const e of sim.events) if (e.type === 'hit' && e.player) hit += e.amount;
    }
    expect(hit).toBeGreaterThan(0);
    expect(hit).toBeLessThanOrEqual(0.35 * (player().get(Health)?.max ?? 0));
  });

  test('the blast sets off the next canister, which warns as well', () => {
    const { state, canister } = start();
    const other = state.slagCanisters[1];
    if (!other) throw new Error('no second canister');
    Object.assign(other, { x: canister.x + 1.5, z: canister.z });
    strikeHazardsInArc(sim, canister.x - 1, canister.z, 0, Math.PI * 2, 1, 1e4);
    burnFuse();
    expect([canister.detonated, other.detonated]).toEqual([true, false]);
    for (let i = 0; i < 30; i++) step(sim, noActions());
    expect(other.detonated).toBe(true);
  });

  test("a barrel's explosion and a shot reach it too", () => {
    const { canister, state } = start();
    sim.pendingExplosions.push({ x: canister.x, z: canister.z });
    step(sim, noActions());
    expect(canister.hp).toBeLessThan(canister.maxHp);
    const next = state.slagCanisters.find((c) => !c.detonated && c !== canister);
    if (!next) throw new Error('no second canister');
    const e = sim.world.spawn(
      Projectile({ damage: 5, radius: 0.15, ttl: 60, fromPlayer: true } as never),
      Position({ x: next.x, z: next.z }),
      Velocity({ x: 0.1, z: 0 }),
    );
    step(sim, noActions());
    expect(next.hp).toBe(next.maxHp - 5);
    expect(sim.world.has(e)).toBe(false);
  });

  test('swings that break crates strike hazards as well', () => {
    const { canister } = start();
    damagePropsInArc(sim, canister.x, canister.z, 0, Math.PI * 2, 1, 3);
    expect(canister.hp).toBe(canister.maxHp - 3);
  });
});

describe('coolant pipes', () => {
  test('a broken pipe leaves a pool that slows everyone in it by 40 percent and then dries up', () => {
    const { pipe } = start();
    expect(coolantSlow(coolantPoolsOf(sim), pipe.x, pipe.z)).toBe(1);
    strikeHazardsInArc(sim, pipe.x, pipe.z, 0, Math.PI * 2, 1, 1e4);
    step(sim, noActions());
    expect(pipe.ruptured).toBe(true);
    expect(sim.events).toContainEqual({ type: 'foam', x: pipe.x, z: pipe.z });
    expect(coolantSlow(coolantPoolsOf(sim), pipe.x, pipe.z)).toBe(0.6);
    expect(coolantSlow(coolantPoolsOf(sim), pipe.x + HAZARD_TUNING.coolant.poolRadius + 0.1, pipe.z)).toBe(1);
    for (let i = 0; i < HAZARD_TUNING.coolant.poolDurationSteps; i++) step(sim, noActions());
    expect(coolantSlow(coolantPoolsOf(sim), pipe.x, pipe.z)).toBe(1);
  });

  test('the player walks slower through the pool', () => {
    const { state, pipe } = start();
    const run = () => {
      at(pipe.x, pipe.z);
      player().set(Velocity, { x: 0, z: 0 });
      let far = 0;
      for (const [moveX, moveZ] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        at(pipe.x, pipe.z);
        player().set(Velocity, { x: 0, z: 0 });
        for (let i = 0; i < 20; i++) step(sim, { ...noActions(), moveX, moveZ });
        const p = player().get(Position);
        far = Math.max(far, Math.hypot((p?.x ?? 0) - pipe.x, (p?.z ?? 0) - pipe.z));
      }
      return far;
    };
    const dry = run();
    strikeHazardsInArc(sim, pipe.x, pipe.z, 0, Math.PI * 2, 1, 1e4);
    const wet = run();
    expect(state.coolantPools).toHaveLength(1);
    expect(wet / dry).toBeGreaterThan(0.5);
    expect(wet / dry).toBeLessThan(0.7);
  });
});

describe('placement', () => {
  test.each([
    ['foundry', 1],
    ['foundry', 7],
    ['foundry', 42],
    ['stacks', 7],
    ['stacks', 42],
  ] as const)('%s, seed %i: against a wall, spread along the way to the exit', (scene, seed) => {
    sim = createSim({ seed, scene }) as SimInternal;
    step(sim, noActions());
    const state = getWorldFloorHazardsState(sim);
    if (!state) throw new Error('no hazards');
    const { level } = sim;
    const tile = (x: number, z: number) => {
      const { col, row } = worldToHex(x, z);
      return level.tiles[row * level.w + col];
    };
    const spots = [...state.slagCanisters, ...state.coolantConduits];
    expect(state.slagCanisters).toHaveLength(6);
    expect(state.coolantConduits).toHaveLength(4);
    const route = levelRoute(level);
    for (const s of spots) {
      expect(tile(s.x, s.z)).toBe(Tile.FLOOR);
      const walls = [0, 60, 120, 180, 240, 300].filter((deg) => {
        const a = (deg * Math.PI) / 180;
        return tile(s.x + Math.cos(a) * 1.07, s.z + Math.sin(a) * 1.07) === Tile.WALL;
      });
      expect(walls.length, s.id).toBeGreaterThan(0);
      expect(Math.hypot(s.x - level.start.x, s.z - level.start.z)).toBeGreaterThan(5);
    }
    // Every third of the way has one within 12 m.
    for (let third = 0; third < 3; third++) {
      const part = route.slice((third * route.length) / 3, ((third + 1) * route.length) / 3);
      expect(part.some((p) => spots.some((s) => Math.hypot(p.x - s.x, p.z - s.z) < 12))).toBe(true);
    }
  });
});
