import { describe, expect, test } from 'vitest';
import { Tile } from '../../../src/sim/level/schema';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { projectileStep } from '../../../src/sim/systems/projectiles';
import { ENEMY } from '../../../src/sim/tuning';
import { Paint } from '../../../src/sim/world/events';
import { cellAt } from '../../../src/sim/world/nav';
import {
  Body,
  Enemy,
  Health,
  PaintGrid,
  Player,
  Position,
  Projectile,
  PropEntity,
  Velocity,
} from '../../../src/sim/world/traits';
import { hpOf, must, placePlayer, player, refSim, spawn } from './helpers';

function spawnTestProjectile(
  sim: SimInternal,
  opts: {
    kind?: 'zap' | 'slug' | 'canister' | 'round' | 'pellet';
    fromPlayer?: boolean;
    x: number;
    z: number;
    vx?: number;
    vz?: number;
    damage?: number;
    ttl?: number;
    radius?: number;
    pierce?: number;
    knockback?: number;
    stagger?: number;
    sx?: number;
    sz?: number;
    tx?: number;
    tz?: number;
    total?: number;
    source?: number;
  },
) {
  const e = sim.world.spawn(
    Projectile({
      kind: opts.kind ?? 'round',
      fromPlayer: opts.fromPlayer ?? true,
      damage: opts.damage ?? 20,
      ttl: opts.ttl ?? 30,
      radius: opts.radius ?? 0.2,
      crit: false,
    }),
    Position({ x: opts.x, z: opts.z }),
    Velocity({ x: opts.vx ?? 0, z: opts.vz ?? 0 }),
  );
  sim.projExtra.set(e, {
    pierce: opts.pierce ?? 0,
    hits: [],
    knockback: opts.knockback ?? 0,
    stagger: opts.stagger ?? 0,
    sx: opts.sx ?? opts.x,
    sz: opts.sz ?? opts.z,
    tx: opts.tx ?? opts.x,
    tz: opts.tz ?? opts.z,
    total: opts.total ?? ENEMY.canisterSteps,
    source: opts.source ?? 0,
  });
  return e;
}

describe('projectileStep', () => {
  test('advances projectile along velocity and cleans up deterministically on TTL expiry', () => {
    const sim = refSim(7);
    const e = spawnTestProjectile(sim, {
      x: 10,
      z: 10,
      vx: 6, // 0.1 m per 1/60s step
      vz: 0,
      ttl: 2,
    });

    projectileStep(sim);
    expect(sim.world.has(e)).toBe(true);
    expect(must(e.get(Position)).x).toBeCloseTo(10.1, 5);
    expect(must(e.get(Projectile)).ttl).toBe(1);

    projectileStep(sim);
    expect(sim.world.has(e)).toBe(false);
    expect(sim.projExtra.has(e)).toBe(false);
  });

  test('destroys projectile and cleans projExtra on wall collision', () => {
    const sim = refSim(7);
    // Find a walkable floor cell immediately east of a wall cell (including border x=0).
    const { w, h, tiles } = sim.level;
    let wallX = -1;
    let wallZ = -1;
    for (let z = 1; z < h - 1; z++) {
      for (let x = 0; x < w - 1; x++) {
        if (tiles[z * w + x] === Tile.WALL && tiles[z * w + (x + 1)] === Tile.FLOOR) {
          wallX = x + 1.1;
          wallZ = z + 0.5;
          break;
        }
      }
      if (wallX >= 0) break;
    }
    expect(wallX).toBeGreaterThan(0);

    const e = spawnTestProjectile(sim, {
      x: wallX,
      z: wallZ,
      vx: -90, // travels 1.5 m into the wall in one step
      vz: 0,
      ttl: 20,
    });

    projectileStep(sim);
    expect(sim.world.has(e)).toBe(false);
    expect(sim.projExtra.has(e)).toBe(false);
  });

  test('non-piercing player projectile damages one enemy and is destroyed', () => {
    const sim = refSim(7);
    const target = spawn(sim, 'standin', 14, 12);
    const beforeHp = hpOf(target);

    const e = spawnTestProjectile(sim, {
      fromPlayer: true,
      x: 13.5,
      z: 12,
      vx: 60, // 1 m in one step, crosses x=14
      vz: 0,
      damage: 15,
      ttl: 10,
      pierce: 0,
    });

    projectileStep(sim);
    expect(hpOf(target)).toBeLessThan(beforeHp);
    expect(sim.world.has(e)).toBe(false);
    expect(sim.projExtra.has(e)).toBe(false);
  });

  test('piercing player projectile passes through first enemy and hits second enemy without double-hitting', () => {
    const sim = refSim(7);
    const first = spawn(sim, 'standin', 13, 12);
    const second = spawn(sim, 'standin', 15, 12);
    const hp1Before = hpOf(first);
    const hp2Before = hpOf(second);

    const e = spawnTestProjectile(sim, {
      fromPlayer: true,
      x: 12.2,
      z: 12,
      vx: 60, // 1 m/step
      vz: 0,
      damage: 10,
      ttl: 10,
      pierce: 1,
    });

    // Step 1: crosses first enemy (x=13), decrements pierce to 0, stays alive
    projectileStep(sim);
    expect(hpOf(first)).toBeLessThan(hp1Before);
    expect(hpOf(second)).toBe(hp2Before);
    expect(sim.world.has(e)).toBe(true);
    expect(sim.projExtra.get(e)?.pierce).toBe(0);
    expect(sim.projExtra.get(e)?.hits).toContain(first);

    const hp1AfterHit = hpOf(first);
    // Step 2 & 3: advances to second enemy (x=15), hits second and terminates
    projectileStep(sim);
    projectileStep(sim);
    expect(hpOf(first)).toBe(hp1AfterHit);
    expect(hpOf(second)).toBeLessThan(hp2Before);
    expect(sim.world.has(e)).toBe(false);
    expect(sim.projExtra.has(e)).toBe(false);
  });

  test('non-piercing projectile stops on breakable prop while piercing shatters it without spending pierce', () => {
    const sim = refSim(7);

    // Case 1: non-piercing hits prop and stops
    const prop1 = sim.world.spawn(
      PropEntity({ index: 0, kind: 'crate', hp: 50 }),
      Position({ x: 14, z: 12 }),
    );
    const p1 = spawnTestProjectile(sim, {
      fromPlayer: true,
      x: 13.5,
      z: 12,
      vx: 60,
      vz: 0,
      damage: 10,
      ttl: 10,
      pierce: 0,
    });
    projectileStep(sim);
    expect(sim.world.has(p1)).toBe(false);
    expect(must(prop1.get(PropEntity)).hp).toBeLessThan(50);
    prop1.destroy();

    // Case 2: piercing hits prop and continues with pierce intact to hit enemy behind it
    const prop2 = sim.world.spawn(
      PropEntity({ index: 1, kind: 'crate', hp: 50 }),
      Position({ x: 14, z: 14 }),
    );
    const enemy = spawn(sim, 'standin', 15, 14);
    const enemyHpBefore = hpOf(enemy);
    const p2 = spawnTestProjectile(sim, {
      fromPlayer: true,
      x: 13.5,
      z: 14,
      vx: 120, // 2 m in one step -> hits prop at 14 and enemy at 15
      vz: 0,
      damage: 10,
      ttl: 10,
      pierce: 1,
    });
    projectileStep(sim);
    expect(must(prop2.get(PropEntity)).hp).toBeLessThan(50);
    expect(hpOf(enemy)).toBeLessThan(enemyHpBefore);
    // Pierce was spent on the enemy (1 -> 0), NOT on the prop, so the projectile survived!
    expect(sim.world.has(p2)).toBe(true);
    expect(sim.projExtra.get(p2)?.pierce).toBe(0);
    expect(sim.world.query(Enemy).length).toBeGreaterThanOrEqual(1);
  });

  test('enemy projectile hurts player when vulnerable and passes through during iframes', () => {
    const sim = refSim(7);
    placePlayer(sim, 12, 12);
    const pe = player(sim);
    const hpStart = must(pe.get(Health)).hp;

    // With iframes active, enemy zap passes through without damaging or dying
    const pRec = must(pe.get(Player));
    pe.set(Player, { ...pRec, iframes: 10 });
    const zapIframe = spawnTestProjectile(sim, {
      kind: 'zap',
      fromPlayer: false,
      x: 11.6,
      z: 12,
      vx: 60,
      vz: 0,
      damage: 15,
      ttl: 10,
    });
    projectileStep(sim);
    expect(must(pe.get(Health)).hp).toBe(hpStart);
    expect(sim.world.has(zapIframe)).toBe(true);
    sim.projExtra.delete(zapIframe);
    zapIframe.destroy();

    // Without iframes, enemy zap hits player and is destroyed
    pe.set(Player, { ...must(pe.get(Player)), iframes: 0 });
    const zapHit = spawnTestProjectile(sim, {
      kind: 'zap',
      fromPlayer: false,
      x: 11.6,
      z: 12,
      vx: 60,
      vz: 0,
      damage: 15,
      ttl: 10,
    });
    projectileStep(sim);
    expect(must(pe.get(Health)).hp).toBeLessThan(hpStart);
    expect(sim.world.has(zapHit)).toBe(false);
    expect(sim.projExtra.has(zapHit)).toBe(false);
  });

  test('canister interpolates to target, splats ochre paint, damages nearby player, and cleans up', () => {
    const sim = refSim(7);
    placePlayer(sim, 14, 12);
    const pe = player(sim);
    pe.set(Player, { ...must(pe.get(Player)), iframes: 0 });
    const hpStart = must(pe.get(Health)).hp;

    const canister = spawnTestProjectile(sim, {
      kind: 'canister',
      fromPlayer: false,
      x: 10,
      z: 12,
      sx: 10,
      sz: 12,
      tx: 14,
      tz: 12,
      damage: 12,
      ttl: 2,
      total: 2,
    });

    // Step 1: halfway to target (t = 0.5 -> x = 12), still in flight
    projectileStep(sim);
    expect(sim.world.has(canister)).toBe(true);
    expect(must(canister.get(Position)).x).toBeCloseTo(12, 5);
    expect(must(pe.get(Health)).hp).toBe(hpStart);

    // Step 2: lands at (14, 12), splats ochre paint, hurts player, destroys canister
    projectileStep(sim);
    expect(sim.world.has(canister)).toBe(false);
    expect(sim.projExtra.has(canister)).toBe(false);
    expect(must(pe.get(Health)).hp).toBeLessThan(hpStart);

    const grid = must(sim.world.get(PaintGrid));
    const idx = cellAt(sim.nav, 14, 12);
    expect(grid.cells[idx]).toBe(Paint.OCHRE);
    expect(must(pe.get(Body)).radius).toBeGreaterThan(0);
  });
});
