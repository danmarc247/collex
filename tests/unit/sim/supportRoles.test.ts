/** The four support enemies. Spec: openspec/changes/enemy-support-roles. */
import type { Entity } from 'koota';
import { describe, expect, it } from 'vitest';
import type { SupportRole } from '../../../src/shared/supportRoles';
import { SUPPORT } from '../../../src/sim/enemies/supportRoles';
import { Tile } from '../../../src/sim/level';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { collectLiveHostiles } from '../../../src/sim/systems/flow/floorHostiles';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { readSupport, setSupportRole } from '../../../src/sim/systems/supportRoles';
import { buildNav } from '../../../src/sim/world/nav';
import {
  Drop,
  Enemy,
  Facing,
  Health,
  Position,
  PrevPosition,
  Projectile,
  Run,
  Velocity,
} from '../../../src/sim/world/traits';
import { actions, hpOf, invulnerable, must, ofType, placePlayer, refSim, run, spawn } from './helpers';

const STILL = actions();
const hit = { crit: false, dirX: 0, dirZ: 1, knockback: 0, stagger: 0, leech: false } as const;

/** A stand-in with a role. Angle 0 looks to +z. */
function support(sim: SimInternal, role: SupportRole, x: number, z: number, angle = 0, awake = true): Entity {
  const e = spawn(sim, 'standin', x, z, { awake });
  e.set(Facing, { angle, prev: angle });
  setSupportRole(sim, e, role);
  return e;
}

/** A shot of the player from (x, z) in direction (dx, dz). */
function shoot(sim: SimInternal, x: number, z: number, dx: number, dz: number, stagger = 0): void {
  const e = sim.world.spawn(
    Projectile({ kind: 'round', fromPlayer: true, damage: 5, ttl: 60, radius: 0.1, crit: false }),
    Position({ x, z }),
    PrevPosition({ x, z }),
    Velocity({ x: dx * 20, z: dz * 20 }),
    Facing({ angle: Math.atan2(dx, dz), prev: 0 }),
  );
  sim.projExtra.set(e, {
    pierce: 0,
    hits: [],
    knockback: 0,
    stagger,
    sx: x,
    sz: z,
    tx: 0,
    tz: 0,
    total: 60,
    source: 0,
  });
}

const stateOf = (e: Entity) => must(e.get(Enemy)).state;
const setHp = (e: Entity, share: number) => {
  const h = must(e.get(Health));
  e.set(Health, { hp: h.max * share, max: h.max });
};

describe('shield carrier', () => {
  const stage = () => {
    const sim = refSim();
    placePlayer(sim, 3, 21);
    invulnerable(sim);
    const carrier = support(sim, 'carrier', 12, 6, 0, false);
    const ally = spawn(sim, 'standin', 12, 4.6);
    return { sim, carrier, ally };
  };

  it('Shot from the front: neither the carrier nor the ally behind it loses health', () => {
    const { sim, carrier, ally } = stage();
    const before = [hpOf(carrier), hpOf(ally)];
    shoot(sim, 12, 8, 0, -1);
    // past the carrier's side, at the ally in its cover
    shoot(sim, 12.95, 6.6, -0.42, -0.9);
    const log = run(sim, STILL, 12);
    expect([hpOf(carrier), hpOf(ally)]).toEqual(before);
    expect(ofType(log, 'support').filter((l) => l.ev.action === 'block')).toHaveLength(2);
  });

  it('Shot from behind and from the side: the carrier loses health', () => {
    for (const [x, z, dx, dz] of [
      [12, 5.2, 0, 1],
      [14, 6, -1, 0],
    ] as const) {
      const { sim, carrier, ally } = stage();
      ally.destroy();
      const before = hpOf(carrier);
      shoot(sim, x, z, dx, dz);
      run(sim, STILL, 8);
      expect(hpOf(carrier)).toBeLessThan(before);
    }
  });

  it('does not cover an ally in front of it or farther than 2 m behind', () => {
    for (const z of [7.2, 3.2]) {
      const { sim, ally } = stage();
      ally.set(Position, { x: 12, z });
      const before = hpOf(ally);
      if (z > 6) shoot(sim, 12, 9, 0, -1);
      else shoot(sim, 13.4, 4.6, -0.7, -0.7);
      run(sim, STILL, 10);
      expect(hpOf(ally)).toBeLessThan(before);
    }
  });

  it('explosions and swings pass', () => {
    const { sim, carrier } = stage();
    const before = hpOf(carrier);
    damageEnemy(sim, carrier, 5, hit);
    expect(hpOf(carrier)).toBeLessThan(before);
  });

  it('a stagger drops the shield for 180 steps, also one that stopped shots build up', () => {
    const { sim, carrier } = stage();
    shoot(sim, 12, 8, 0, -1, 100);
    const log = run(sim, STILL, 200);
    const seen = ofType(log, 'support');
    const drop = must(seen.find((l) => l.ev.action === 'drop'));
    const raise = must(seen.find((l) => l.ev.action === 'raise'));
    expect(raise.tick - drop.tick).toBe(SUPPORT.carrier.downSteps);
    expect(readSupport(sim.world, carrier)).toEqual({ role: 'carrier', shield: true, blocked: false });
  });

  it('turns slowly enough for a player to get behind it', () => {
    const { sim, carrier } = stage();
    carrier.set(Enemy, { ...must(carrier.get(Enemy)), awake: true });
    placePlayer(sim, 12, 4.4);
    run(sim, STILL, 20);
    expect(Math.abs(must(carrier.get(Facing)).angle)).toBeLessThan(Math.PI / 2);
    expect(stateOf(carrier)).toBe('chase');
  });
});

describe('repairer', () => {
  const stage = () => {
    const sim = refSim();
    placePlayer(sim, 12, 20.5);
    invulnerable(sim);
    const repairer = support(sim, 'repairer', 9, 12.5);
    // asleep, so that it stays 5 m away
    const ally = spawn(sim, 'standin', 14, 12.5, { pack: 7 });
    setHp(ally, 0.5);
    return { sim, repairer, ally };
  };
  const still = (sim: SimInternal, repairer: Entity, ally: Entity) => () => {
    repairer.set(Position, { x: 9, z: 12.5 });
    ally.set(Position, { x: 14, z: 12.5 });
    placePlayer(sim, 12, 20.5);
  };

  it('Repair: a stand-in at half health gains 20 % in 300 steps', () => {
    const { sim, repairer, ally } = stage();
    run(sim, STILL, 300, still(sim, repairer, ally));
    const h = must(ally.get(Health));
    expect(h.hp / h.max).toBeCloseTo(0.7, 3);
    expect(readSupport(sim.world, repairer)).toEqual({ role: 'repairer', ally: Number(ally) });
  });

  it('Interrupted: a hit stops it for 90 steps', () => {
    const { sim, repairer, ally } = stage();
    run(sim, STILL, 30, still(sim, repairer, ally));
    const before = hpOf(ally);
    damageEnemy(sim, repairer, 1, hit);
    const log = run(sim, STILL, 90, still(sim, repairer, ally));
    expect(hpOf(ally)).toBe(before);
    expect(ofType(log, 'support').map((l) => l.ev.action)).toEqual(['cut']);
    run(sim, STILL, 10, still(sim, repairer, ally));
    expect(hpOf(ally)).toBeGreaterThan(before);
  });

  it('repairs no elite, no boss, no other repairer and nobody beyond 8 m', () => {
    const sim = refSim();
    placePlayer(sim, 12, 20.5);
    invulnerable(sim);
    support(sim, 'repairer', 12, 12);
    const others = [
      spawn(sim, 'standin', 10, 12, { elite: true, pack: 1 }),
      spawn(sim, 'understudy', 14, 10, { pack: 2 }),
      support(sim, 'repairer', 12, 10, 0, false),
      spawn(sim, 'standin', 12, 2.5, { pack: 4 }),
    ];
    // the boss gets its full health in its first step
    run(sim, STILL, 1);
    for (const e of others) setHp(e, 0.5);
    const before = others.map(hpOf);
    run(sim, STILL, 20);
    expect(others.map(hpOf)).toEqual(before);
  });

  it('backs off from the player and never attacks', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    invulnerable(sim);
    const e = support(sim, 'repairer', 12, 9);
    const seen = new Set<string>();
    run(sim, STILL, 240, () => seen.add(stateOf(e)));
    const p = must(e.get(Position));
    expect(Math.hypot(p.x - 12, p.z - 12)).toBeGreaterThan(5.5);
    expect(seen.has('windup')).toBe(false);
  });
});

describe('caller', () => {
  const stage = () => {
    const sim = refSim();
    placePlayer(sim, 12, 18);
    invulnerable(sim);
    return { sim, caller: support(sim, 'caller', 12, 10) };
  };
  const toCall = (sim: SimInternal, caller: Entity) => {
    for (let i = 0; i < 200 && stateOf(caller) !== 'windup'; i++) run(sim, STILL, 1);
    expect(stateOf(caller)).toBe('windup');
  };
  const enemies = (sim: SimInternal) => sim.world.query(Enemy).length;

  it('marks the places for 90 steps, then two enemies stand there', () => {
    const { sim, caller } = stage();
    toCall(sim, caller);
    expect(readSupport(sim.world, caller)).toMatchObject({ role: 'caller', spots: [{}, {}] });
    run(sim, STILL, 89);
    expect(enemies(sim)).toBe(1);
    run(sim, STILL, 1);
    expect(enemies(sim)).toBe(3);
  });

  it('Stopped in time: no enemy appears when it dies or staggers in the wind-up', () => {
    for (const how of ['kill', 'stagger'] as const) {
      const { sim, caller } = stage();
      toCall(sim, caller);
      run(sim, STILL, 40);
      if (how === 'kill') damageEnemy(sim, caller, 1e6, hit);
      else damageEnemy(sim, caller, 1, { ...hit, stagger: 200 });
      const log = run(sim, STILL, 80);
      expect(enemies(sim)).toBe(how === 'kill' ? 0 : 1);
      if (how === 'stagger') expect(ofType(log, 'support').map((l) => l.ev.action)).toEqual(['cut']);
    }
  });

  it('Limit: left alone for 3,600 steps it calls 6 enemies in total', () => {
    const { sim } = stage();
    run(sim, STILL, 3600);
    expect(enemies(sim)).toBe(7);
  });

  it('called enemies give no loot and no XP and do not count towards clearance', () => {
    const { sim, caller } = stage();
    toCall(sim, caller);
    run(sim, STILL, 91);
    const called = [...sim.world.query(Enemy)].filter((e) => e !== caller);
    expect(called).toHaveLength(2);
    expect(collectLiveHostiles(sim).map((h) => h.id)).toEqual([Number(caller)]);
    const xp = must(sim.world.get(Run)).xp;
    for (const e of called) damageEnemy(sim, e, 1e6, hit);
    expect(sim.world.query(Drop).length).toBe(0);
    expect(must(sim.world.get(Run)).xp).toBe(xp);
  });
});

describe('turret', () => {
  const bolts = (sim: SimInternal) =>
    ofType(run(sim, STILL, 400), 'support').filter((l) => l.ev.action === 'fire');

  it('fires bursts of three along a line marked for at least 45 steps and never moves', () => {
    const sim = refSim();
    placePlayer(sim, 12, 17);
    invulnerable(sim);
    const e = support(sim, 'turret', 12, 10);
    damageEnemy(sim, e, 1, { ...hit, knockback: 3 });
    const log = run(sim, STILL, 200);
    const line = must(ofType(log, 'telegraph')[0]);
    const shots = ofType(log, 'support').filter((l) => l.ev.action === 'fire');
    expect(line.ev.steps).toBeGreaterThanOrEqual(45);
    expect(must(shots[0]).tick - line.tick).toBeGreaterThanOrEqual(45);
    expect(shots.slice(0, 3).map((s) => s.tick - must(shots[0]).tick)).toEqual([0, 6, 12]);
    expect(e.get(Position)).toMatchObject({ x: 12, z: 10 });
  });

  it('Behind a wall: it does not fire', () => {
    const sim = refSim();
    placePlayer(sim, 12, 17);
    invulnerable(sim);
    for (let x = 0; x < sim.level.w; x++) sim.level.tiles[14 * sim.level.w + x] = Tile.WALL;
    sim.nav = buildNav(sim.level);
    support(sim, 'turret', 12, 10);
    expect(bolts(sim)).toHaveLength(0);
  });

  it('stands still while it sleeps', () => {
    const sim = refSim();
    placePlayer(sim, 1.5, 22);
    const e = support(sim, 'turret', 18, 4, 0, false);
    run(sim, STILL, 300);
    expect(e.get(Position)).toMatchObject({ x: 18, z: 4 });
    expect(Number.isFinite(must(e.get(Facing)).angle)).toBe(true);
  });
});
