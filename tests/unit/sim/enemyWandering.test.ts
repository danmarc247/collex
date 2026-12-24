/** Sleeping packs stroll around their places. Spec: seeded-wander-steering. */
import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { roomAt, roomInMetres } from '../../../src/sim/level';
import { wakePack } from '../../../src/sim/systems/combat';
import { ensureRoamingEntry } from '../../../src/sim/systems/enemies/roaming';
import { PACK_WANDER, wanderHome, wanderPointOf } from '../../../src/sim/systems/enemies/wandering';
import { setSupportRole } from '../../../src/sim/systems/supportRoles';
import { ENEMY } from '../../../src/sim/tuning';
import { walkable } from '../../../src/sim/world/nav';
import { Body, Enemy, Position } from '../../../src/sim/world/traits';
import { actions, makeSim, must, run, spawn } from './helpers';

const FLOORS = [
  ['tenement', 7],
  ['tenement', 11],
  ['foundry', 7],
] as const;

/** The player waits at the entrance, where nobody sees it. */
const floor = (scene: 'tenement' | 'foundry', seed: number) => makeSim({ scene, seed });
const enemies = (sim: SimInternal) => [...sim.world.query(Enemy, Position)];
const at = (e: Entity) => ({ ...must(e.get(Position)) });
const asleep = (e: Entity) => !must(e.get(Enemy)).awake;
const strollers = (sim: SimInternal) => enemies(sim).filter((e) => wanderPointOf(sim, e));

describe('idle packs wander', () => {
  test('Same seed, same way', () => {
    const way = (seed: number) => {
      const sim = floor('tenement', seed);
      run(sim, actions(), 1200);
      return enemies(sim).map(at);
    };
    const first = way(7);
    expect(way(7)).toEqual(first);
    expect(way(8)).not.toEqual(first);
  });

  test('Other rolls stay', () => {
    const next = (still: boolean) => {
      const sim = floor('tenement', 7);
      // Points of interest keep their guards still: name every pack a guard, one after the other.
      if (still) for (const e of enemies(sim)) setSupportRole(sim, e, 'turret');
      run(sim, actions(), 600);
      const { loot, combat, spawn: spawns } = sim.rng;
      return [loot, combat, spawns].map((rng) => [rng.next(), rng.next(), rng.next()]);
    };
    expect(next(false)).toEqual(next(true));
  });

  test.each(FLOORS)('Stays in its room and away from its doors: %s, seed %i', (scene, seed) => {
    const sim = floor(scene, seed);
    run(sim, actions(), 1);
    const members = strollers(sim).map((e) => {
      const point = must(wanderPointOf(sim, e));
      const room = roomInMetres(must(roomAt(sim.level.rooms, point.homeX, point.homeZ)));
      return { e, point, room, start: at(e), x: 0, z: 0, far: 0 };
    });
    expect(members.length).toBeGreaterThan(10);
    let worst = 0;
    let closest = Number.POSITIVE_INFINITY;
    let strayed = 0;
    let blocked = 0;
    for (let i = 0; i < 1800; i++) {
      for (const m of members) Object.assign(m, { x: m.point.x, z: m.point.z });
      run(sim, actions(), 1);
      for (const m of members) {
        if (!asleep(m.e)) continue;
        const { point, room } = m;
        const p = at(m.e);
        m.far = Math.max(m.far, Math.hypot(p.x - m.start.x, p.z - m.start.z));
        if (!walkable(sim.nav, p.x, p.z)) blocked++;
        const over = Math.max(Math.abs(p.x - room.x) - room.w / 2, Math.abs(p.z - room.z) - room.h / 2);
        strayed = Math.max(strayed, over);
        if (!point.walking || (point.x === m.x && point.z === m.z)) continue;
        const away = Math.hypot(point.x - point.homeX, point.z - point.homeZ);
        const wasAway = Math.hypot(m.x - point.homeX, m.z - point.homeZ);
        // Outside its leash, where others pushed the enemy, the point only comes back.
        if (away > PACK_WANDER.leash) worst = Math.max(worst, away - wasAway);
        const gap = Math.min(
          room.w / 2 - Math.abs(point.x - room.x),
          room.h / 2 - Math.abs(point.z - room.z),
        );
        // It looks half a metre ahead: a stroll that starts at the edge leads inwards.
        closest = Math.min(closest, gap);
      }
    }
    expect(blocked).toBe(0);
    // Without wandering, the spacing of a pack pushes members up to 0.58 m over the edge (six floors measured).
    expect(strayed).toBeLessThan(0.6);
    expect(worst).toBeLessThanOrEqual(0);
    expect(closest).toBeGreaterThan(PACK_WANDER.edge - 0.51);
    expect(members.filter((m) => m.far > 0.4).length / members.length).toBeGreaterThan(0.5);
  });

  test('Stops when it notices the player', () => {
    const sim = floor('tenement', 7);
    run(sim, actions(), 600);
    const e = must(strollers(sim).find(asleep));
    wakePack(sim, must(e.get(Enemy)).pack);
    const { x, z, steps } = must(wanderPointOf(sim, e));
    run(sim, actions(), 120);
    expect(wanderPointOf(sim, e)).toMatchObject({ x, z, steps });
  });

  test('turrets and the guards of a point of interest stay on their places', () => {
    const sim = floor('tenement', 7);
    const [turret, guard] = enemies(sim).filter((e) => {
      const p = at(e);
      return roomAt(sim.level.rooms, p.x, p.z)?.kind === 'combat';
    });
    setSupportRole(sim, must(turret), 'turret');
    const pack = must(must(guard).get(Enemy)).pack;
    sim.level.point = { kind: 'store', x: 0, z: 0, room: 0, prop: 0, pack };
    run(sim, actions(), 60);
    expect(wanderPointOf(sim, must(turret))).toBeNull();
    expect(wanderPointOf(sim, must(guard))).toBeNull();
  });

  test('Step time: 300 sleeping enemies wander in under 0.2 ms at the median', () => {
    const sim = floor('tenement', 7);
    const home = must(sim.level.rooms.find((r) => r.kind === 'combat'));
    const area = roomInMetres(home);
    for (let i = 0; i < 300; i++) spawn(sim, 'standin', area.x, area.z, { pack: 900 + i });
    run(sim, actions(), 1);
    const states = strollers(sim)
      .filter((e) => must(e.get(Enemy)).pack >= 900)
      .map((e) => {
        const entry = ensureRoamingEntry(
          sim,
          e,
          must(e.get(Enemy)),
          ENEMY as never,
          must(sim.enemyExtra.get(e)),
          at(e),
          { angle: 0 },
        );
        if (entry.kind !== 'room_pack') throw new Error('not a pack');
        return { e, state: entry.state };
      });
    expect(states).toHaveLength(300);
    expect(must(states[0]).e.get(Body)).toBeTruthy();
    const samples: number[] = [];
    for (let i = 0; i < 1200; i++) {
      const t = performance.now();
      for (const { e, state } of states) wanderHome(sim, e, state, null);
      samples.push(performance.now() - t);
    }
    samples.sort((a, b) => a - b);
    console.info('wandering of 300, median ms', samples[600]);
    expect(samples[600]).toBeLessThan(0.2);
  });
});
