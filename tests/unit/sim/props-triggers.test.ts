import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import type { PropKind } from '../../../src/sim/level/schema';
import { PROP_RULES } from '../../../src/sim/level/tuning';
import { step } from '../../../src/sim/step';
import { setActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import { assignSkill, getSkillLoadout } from '../../../src/sim/systems/skills';
import { DODGE, PROPS } from '../../../src/sim/tuning';
import { cellAt } from '../../../src/sim/world/nav';
import {
  Facing,
  Position,
  PrevPosition,
  Projectile,
  PropEntity,
  Velocity,
} from '../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  hpOf,
  ofType,
  placePlayer,
  player,
  playerPos,
  refSim,
  run,
  spawn,
} from './helpers';

/** Places a level prop (updating nav.walk if solid) and spawns its PropEntity if breakable. */
function placeProp(sim: SimInternal, kind: PropKind, x: number, z: number) {
  const rule = PROP_RULES[kind];
  const index = sim.level.props.length;
  sim.level.props.push({
    kind,
    x,
    z,
    rot: 0,
    solid: rule.solid,
    breakable: rule.breakable,
  });
  if (rule.solid) {
    const c = cellAt(sim.nav, x, z);
    if (c >= 0) sim.nav.walk[c] = 0;
  }
  if (!rule.breakable) return { index, entity: null };
  const hp = PROPS.hp[kind] ?? PROPS.hp.default ?? 1;
  const entity = sim.world.spawn(PropEntity({ index, kind, hp }), Position({ x, z }));
  return { index, entity };
}

/** Spawns a player projectile travelling along +z with configurable pierce count. */
function spawnPlayerProjectile(
  sim: SimInternal,
  x: number,
  z: number,
  opts: { pierce: number; damage?: number; speed?: number; radius?: number },
) {
  const speed = opts.speed ?? 40;
  const e = sim.world.spawn(
    Projectile({
      kind: opts.pierce > 0 ? 'round' : 'pellet',
      fromPlayer: true,
      damage: opts.damage ?? 15,
      ttl: 30,
      radius: opts.radius ?? 0.2,
      crit: false,
    }),
    Position({ x, z }),
    PrevPosition({ x, z }),
    Velocity({ x: 0, z: speed }),
    Facing({ angle: 0, prev: 0 }),
  );
  sim.projExtra.set(e, {
    pierce: opts.pierce,
    hits: [],
    knockback: 0.2,
    stagger: 10,
    sx: x,
    sz: z,
    tx: x,
    tz: z,
    total: 30,
    source: 0,
  });
  return e;
}

describe('dodge dash-through prop shatter', () => {
  test('dodging smashes chair, table, and crate along the path without snagging', () => {
    const sim = refSim();
    for (const e of sim.world.query(PropEntity)) e.destroy();
    placePlayer(sim, 12, 8);

    const chair = placeProp(sim, 'chair', 12, 9.5);
    const table = placeProp(sim, 'table', 12, 11.5);
    const crate = placeProp(sim, 'crate', 12, 13.5);
    const tableCell = cellAt(sim.nav, 12, 11.5);
    const crateCell = cellAt(sim.nav, 12, 13.5);
    expect(sim.nav.walk[tableCell]).toBe(0);
    expect(sim.nav.walk[crateCell]).toBe(0);

    // Trigger dodge toward +z, then let the dodge complete.
    step(sim, actions({ dodge: true, moveZ: 1 }));
    const log = run(sim, actions(), DODGE.steps);

    expect(chair.entity && sim.world.has(chair.entity)).toBe(false);
    expect(table.entity && sim.world.has(table.entity)).toBe(false);
    expect(crate.entity && sim.world.has(crate.entity)).toBe(false);
    expect(sim.nav.walk[tableCell]).toBe(1);
    expect(sim.nav.walk[crateCell]).toBe(1);

    // K-04 should cover nearly the full DODGE.distance without snagging on solid breakables.
    const endPos = playerPos(sim);
    expect(endPos.z - 8).toBeGreaterThan(DODGE.distance - 0.15);
    expect(Math.abs(endPos.x - 12)).toBeLessThan(0.05);
    expect(ofType(log, 'propBreak').length).toBeGreaterThanOrEqual(2);
  });

  test('dodging past a red barrel does NOT detonate it or damage K-04', () => {
    const sim = refSim();
    for (const e of sim.world.query(PropEntity)) e.destroy();
    placePlayer(sim, 12, 8);
    const hpBefore = hpOf(player(sim));

    // Place barrel_red close enough to be inside smashRadius during the dodge.
    const barrel = placeProp(sim, 'barrel_red', 12.4, 9.5);

    step(sim, actions({ dodge: true, moveZ: 1 }));
    const log = run(sim, actions(), DODGE.steps);

    expect(barrel.entity && sim.world.has(barrel.entity)).toBe(true);
    expect(ofType(log, 'explosion')).toHaveLength(0);
    expect(hpOf(player(sim))).toBe(hpBefore);
  });
});

describe('dash skill prop shatter', () => {
  test('hydraulic_surge smashes interior props, spares barrel_red, and leaves unbreakable cover intact', () => {
    const sim = refSim();
    for (const e of sim.world.query(PropEntity)) e.destroy();
    placePlayer(sim, 12, 8);

    const chair = placeProp(sim, 'chair', 12, 8.6);
    const table = placeProp(sim, 'table', 12, 9.4);
    const barrel = placeProp(sim, 'barrel_red', 12.5, 9.0);
    const dumpster = placeProp(sim, 'dumpster', 12, 11.2);
    const dumpsterCell = cellAt(sim.nav, 12, 11.2);
    expect(dumpster.entity).toBeNull();
    expect(sim.nav.walk[dumpsterCell]).toBe(0);

    setActiveChassisProfile(sim, 'arc_technician');
    const loadout = getSkillLoadout(sim);
    assignSkill(loadout, 0, 'hydraulic_surge');
    const hpBefore = hpOf(player(sim));

    // Cast skill 1 aiming straight along +z and run through windup (3) + active (8) + buffer.
    step(sim, actions({ skill1: true, aimX: 12, aimZ: 18 }));
    const log = run(sim, actions({ aimX: 12, aimZ: 18 }), 15);

    expect(chair.entity && sim.world.has(chair.entity)).toBe(false);
    expect(table.entity && sim.world.has(table.entity)).toBe(false);
    expect(barrel.entity && sim.world.has(barrel.entity)).toBe(true);
    expect(ofType(log, 'explosion')).toHaveLength(0);
    expect(hpOf(player(sim))).toBe(hpBefore);

    // Unbreakable solid cover stays solid and blocks K-04 from passing through it.
    expect(sim.nav.walk[dumpsterCell]).toBe(0);
    expect(playerPos(sim).z).toBeLessThan(11.2);
  });
});

describe('projectile prop collision and piercing', () => {
  test('piercing projectile shatters breakable props without stopping or consuming pierce, then hits enemies behind', () => {
    const sim = refSim();
    for (const e of sim.world.query(PropEntity)) e.destroy();
    placePlayer(sim, 12, 6);

    const chair = placeProp(sim, 'chair', 12, 9);
    const crate = placeProp(sim, 'crate', 12, 11);
    const enemy1 = spawn(sim, 'enforcer', 12, 13.5);
    const enemy2 = spawn(sim, 'enforcer', 12, 16);
    const hp1Before = hpOf(enemy1);
    const hp2Before = hpOf(enemy2);

    // Rifle-style round with pierce: 1 should shatter both props AND pierce enemy1 to hit enemy2.
    spawnPlayerProjectile(sim, 12, 7, { pierce: 1, damage: 25, speed: 60 });
    run(sim, actions(), 15);

    expect(chair.entity && sim.world.has(chair.entity)).toBe(false);
    expect(crate.entity && sim.world.has(crate.entity)).toBe(false);
    expect(hpOf(enemy1)).toBeLessThan(hp1Before);
    expect(hpOf(enemy2)).toBeLessThan(hp2Before);
  });

  test('equipped rifle shot shatters a breakable table and still hits an enemy behind it', () => {
    const sim = refSim();
    for (const e of sim.world.query(PropEntity)) e.destroy();
    equipWeapon(sim, 'rifle');
    placePlayer(sim, 12, 6);

    const table = placeProp(sim, 'table', 12, 9.5);
    const enemy = spawn(sim, 'enforcer', 12, 13);
    const hpBefore = hpOf(enemy);

    run(sim, actions({ attack: true, aimX: 12, aimZ: 15 }), 25);

    expect(table.entity && sim.world.has(table.entity)).toBe(false);
    expect(hpOf(enemy)).toBeLessThan(hpBefore);
  });

  test('non-breakable solid cover still stops a piercing projectile', () => {
    const sim = refSim();
    for (const e of sim.world.query(PropEntity)) e.destroy();
    placePlayer(sim, 12, 6);

    placeProp(sim, 'booth', 12, 10);
    const enemy = spawn(sim, 'enforcer', 12, 13.5);
    const hpBefore = hpOf(enemy);

    spawnPlayerProjectile(sim, 12, 7, { pierce: 2, damage: 25, speed: 60 });
    run(sim, actions(), 15);

    expect(hpOf(enemy)).toBe(hpBefore);
  });

  test('non-piercing projectile breaks a 1-HP prop on impact and stops before hitting behind it', () => {
    const sim = refSim();
    for (const e of sim.world.query(PropEntity)) e.destroy();
    placePlayer(sim, 12, 6);

    const crate = placeProp(sim, 'crate', 12, 9.5);
    const chairBehind = placeProp(sim, 'chair', 12, 12);
    const enemyBehind = spawn(sim, 'enforcer', 12, 14);
    const hpBefore = hpOf(enemyBehind);

    spawnPlayerProjectile(sim, 12, 7, { pierce: 0, damage: 10, speed: 30 });
    run(sim, actions(), 20);

    expect(crate.entity && sim.world.has(crate.entity)).toBe(false);
    expect(chairBehind.entity && sim.world.has(chairBehind.entity)).toBe(true);
    expect(hpOf(enemyBehind)).toBe(hpBefore);
  });
});
