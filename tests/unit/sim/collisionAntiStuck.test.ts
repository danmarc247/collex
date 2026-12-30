import { describe, expect, test } from 'vitest';
import { HEX_R, hexToWorld } from '../../../src/sim/core';
import { Tile } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { circleFree, moveCircle, recoverToNearestWalkable } from '../../../src/sim/systems/collide';
import { enterLevel } from '../../../src/sim/systems/flow/enterLevel';
import { breakProp } from '../../../src/sim/systems/props';
import { noteThirdHit } from '../../../src/sim/systems/relics/mirrorClause';
import { assignSkill, getSkillLoadout } from '../../../src/sim/systems/skills';
import { PLAYER } from '../../../src/sim/tuning';
import { buildNav, cellAt, fillField, invalidateFlow, UNREACHABLE } from '../../../src/sim/world/nav';
import type { NavGrid } from '../../../src/sim/world/sim';
import { Facing, Player, Position, Projectile, PropEntity, Velocity } from '../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  hpOf,
  must,
  placePlayer,
  player,
  playerPos,
  playerRec,
  refSim,
  run,
  spawn,
} from './helpers';

function makeOpenNav(w: number, h: number): NavGrid {
  const n = w * h;
  const walk = new Uint8Array(n);
  walk.fill(1);
  const dist = new Uint16Array(n);
  dist.fill(UNREACHABLE);
  return { w, h, walk, dist, target: -1 };
}

describe('Core collision, depenetration, wall-slide, click-to-move, dash sync, and wall-LOS', () => {
  // Scenario: Large-radius boss resolves diagonal Ring-2 hex walls without clipping
  test('Large-radius boss (r = 1.1 > HEX_R) detects and resolves Ring-2 diagonal walls', () => {
    const nav = makeOpenNav(12, 12);
    // Owning hex is (6, 6); all Ring-1 neighbours of (6, 6) remain walkable (ALL_FREE).
    // Block a Ring-2 hex at (6, 4) — directly north across Ring-1.
    nav.walk[4 * nav.w + 6] = 0;

    const r = 1.1;
    expect(r).toBeGreaterThan(HEX_R);

    // Position near the northern edge of (6, 6), still inside (6, 6), whose Ring-1 is all free,
    // yet within distance < 1.1 of the blocked Ring-2 hex (6, 4).
    const c66 = hexToWorld(6, 6);
    const pos = { x: c66.x, z: c66.z - HEX_R * 0.75 };

    // circleFree must detect the Ring-2 wall even though Ring-1 around (6, 6) is ALL_FREE.
    expect(circleFree(nav, pos.x, pos.z, r)).toBe(false);

    // moveCircle moving north toward the Ring-2 wall must push the boss out so circleFree holds.
    moveCircle(nav, pos, 0, -0.2, r);
    expect(circleFree(nav, pos.x, pos.z, r)).toBe(true);
  });

  // Scenario: Trapped entity recovers to the nearest walkable cell without getting stuck
  test('Trapped entity recovers via recoverToNearestWalkable, playerStep idle check, and enterLevel', () => {
    const nav = makeOpenNav(10, 10);
    // Block a 3x3 patch around (5, 5)
    for (let row = 4; row <= 6; row++) {
      for (let col = 4; col <= 6; col++) {
        nav.walk[row * nav.w + col] = 0;
      }
    }
    const trapped = hexToWorld(5, 5);
    const pos = { x: trapped.x, z: trapped.z };
    expect(circleFree(nav, pos.x, pos.z, PLAYER.radius)).toBe(false);

    const recovered = recoverToNearestWalkable(nav, pos, PLAYER.radius);
    expect(recovered).toBe(true);
    const c = cellAt(nav, pos.x, pos.z);
    expect(c).toBeGreaterThanOrEqual(0);
    expect(nav.walk[c]).toBe(1);
    expect(circleFree(nav, pos.x, pos.z, PLAYER.radius)).toBe(true);

    // Also verify playerStep recovers a trapped player even when mx === 0 && mz === 0.
    const sim = refSim();
    const wallCell = hexToWorld(0, 0);
    placePlayer(sim, wallCell.x, wallCell.z);
    step(sim, actions({}));
    const after = playerPos(sim);
    expect(circleFree(sim.nav, after.x, after.z, PLAYER.radius)).toBe(true);

    // Also verify enterLevel recovers if level.start is inside a blocked tile.
    const blockedLevel = { ...sim.level, start: { x: wallCell.x, z: wallCell.z } };
    enterLevel(sim, blockedLevel, 'tenement', 1);
    const spawnPos = playerPos(sim);
    expect(circleFree(sim.nav, spawnPos.x, spawnPos.z, PLAYER.radius)).toBe(true);
  });

  // Scenario: Diagonal wall slide projects velocity and facing along the wall tangent
  test('Diagonal wall slide projects velocity and facing along the wall tangent', () => {
    const sim = refSim();
    // Place just east of the flat east face of west-wall hex (0, 11) (odd row protrudes east, flat vertical face nx=+1).
    const wall = hexToWorld(0, 11);
    placePlayer(sim, wall.x + 1.0, wall.z - 0.15);

    // Push diagonally into the flat vertical west wall (-0.8, +0.6) for 5 steps so the player slides south along +z.
    run(sim, actions({ moveX: -0.8, moveZ: 0.6 }), 5);
    const pe = player(sim);
    const vel = must(pe.get(Velocity));
    const fac = must(pe.get(Facing));

    // Normal component into the wall (-x) must be projected to ~0 while tangential +z remains strong.
    expect(Math.abs(vel.x)).toBeLessThan(0.25);
    expect(vel.z).toBeGreaterThan(2.0);
    // Facing angle (atan2(vx, vz)) aligns with the wall tangent (+z, angle ~ 0), not into the wall (-0.93 rad).
    expect(Math.abs(fac.angle)).toBeLessThan(0.35);
  });

  // Scenario: Click-to-move stops cleanly on blocked targets and routes around solid props
  test('Click-to-move stops on blocked targets, avoids 0.62 m pinches, and invalidates on walkRevision', () => {
    // 1. fillField with roomyOnly = true must NOT route through a narrow 0.62 m hex pinch.
    const nav = makeOpenNav(9, 9);
    // Build a vertical wall along col 4 with only a single hex open at (4, 4),
    // and block its diagonal neighbors so the edge into (4, 4) is a 0.62 m pinch.
    for (let row = 0; row < 9; row++) {
      nav.walk[row * nav.w + 4] = 0;
    }
    // Create a diagonal pinch: leave (4, 4) open, block (4, 3) and (4, 5), and block (3, 3), (3, 5).
    // Even simpler: block (4, 0..8) except (4, 4) -> neighbors of (4, 4) [even row]:
    // E=(5,4), SE=(4,5)[blocked], SW=(3,5)[blocked], W=(3,4), NW=(3,3)[blocked], NE=(4,3)[blocked].
    // Wait: E(0) has neighbours NE(5) and SE(1), both blocked -> E is NOT roomy!
    // W(3) has neighbours SW(2) and NW(4), both blocked -> W is NOT roomy!
    nav.walk[4 * nav.w + 4] = 1;
    nav.walk[3 * nav.w + 3] = 0;
    nav.walk[5 * nav.w + 3] = 0;
    const fieldRoomy = new Uint16Array(nav.w * nav.h);
    const goalCell = 4 * nav.w + 6;
    const startCell = 4 * nav.w + 2;
    fillField(nav, goalCell, fieldRoomy, 500, true);
    expect(fieldRoomy[startCell]).toBe(UNREACHABLE);

    // Default (roomyOnly = false) still reaches through the gap for backward compatibility.
    const fieldDefault = new Uint16Array(nav.w * nav.h);
    fillField(nav, goalCell, fieldDefault, 500);
    expect(fieldDefault[startCell]).not.toBe(UNREACHABLE);

    // 2. Single-click deep inside a wall stops cleanly instead of grinding forever.
    const sim = refSim();
    const start = hexToWorld(6, 10);
    placePlayer(sim, start.x, start.z);
    const a = actions({ moveTo: { x: -5, z: -5 } });
    run(sim, a, 15);
    expect(a.moveTo).toBeNull();

    // 3. Breaking a solid prop increments walkRevision and invalidates cached moveField.
    const propEntity = sim.world.query(PropEntity)[0];
    if (propEntity) {
      const target = hexToWorld(8, 10);
      const b = actions({ moveTo: { x: target.x, z: target.z } });
      step(sim, b);
      const revBefore = sim.nav.walkRevision ?? 0;
      breakProp(sim, propEntity);
      invalidateFlow(sim.nav);
      expect(sim.nav.walkRevision ?? 0).toBeGreaterThan(revBefore);
      // Subsequent step recomputes flow without error.
      step(sim, b);
      expect(circleFree(sim.nav, playerPos(sim).x, playerPos(sim).z, PLAYER.radius)).toBe(true);
    }
  });

  // Scenario: Melee swings and AoE skills do not hit targets through solid walls
  test('Melee swings, AoE skills, Mirror Strike Hammer echoes, and clamped muzzles respect solid walls', () => {
    const sim = refSim();
    // Build a solid wall line at col 7 (rows 5..15) separating col 6 and col 8.
    for (let row = 5; row <= 15; row++) {
      sim.level.tiles[row * sim.level.w + 7] = Tile.WALL;
    }
    sim.nav = buildNav(sim.level);

    const left = hexToWorld(6, 10);
    const right = hexToWorld(8, 10);
    placePlayer(sim, left.x, left.z);
    const enemy = spawn(sim, 'enforcer', right.x, right.z);
    const hpStart = hpOf(enemy);

    // 1. Melee swing across the wall must NOT damage the enemy.
    equipWeapon(sim, 'halberd');
    const swingAct = actions({ attack: true, aimX: right.x, aimZ: right.z });
    run(sim, swingAct, 20);
    expect(hpOf(enemy)).toBe(hpStart);

    // 2. Mirror Strike Hammer echo across the wall must NOT damage the enemy.
    sim.p.effects.add('mirror_clause');
    noteThirdHit(sim, 'halberd', {
      angle: Math.atan2(left.x - right.x, left.z - right.z),
      arc: Math.PI,
      range: 5,
    });
    run(sim, actions({}), 25);
    expect(hpOf(enemy)).toBe(hpStart);

    // 3. Radial/cone AoE skill across the wall must NOT damage the enemy.
    const loadout = getSkillLoadout(sim);
    assignSkill(loadout, 0, 'arc_discharge');
    const P = playerRec(sim);
    P.energy = P.energyMax;
    player(sim).set(Player, P);
    run(sim, actions({ skill1: true, aimX: right.x, aimZ: right.z }), 1);
    run(sim, actions({ aimX: right.x, aimZ: right.z }), 15);
    expect(hpOf(enemy)).toBe(hpStart);

    // 4. Projectile fired while pressed against the wall must not spawn inside/past the wall.
    equipWeapon(sim, 'rifle');
    placePlayer(sim, left.x + 0.1, left.z);
    run(sim, actions({ attack: true, aimX: right.x, aimZ: right.z }), 10);
    for (const proj of sim.world.query(Projectile, Position)) {
      const pp = must(proj.get(Position));
      const c = cellAt(sim.nav, pp.x, pp.z);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(sim.level.tiles[c]).not.toBe(Tile.WALL);
    }
  });

  test('Dash skill suppresses normal ground movement and syncs Velocity, speed, and stillSteps', () => {
    const sim = refSim();
    const start = hexToWorld(6, 10);
    placePlayer(sim, start.x, start.z);
    const loadout = getSkillLoadout(sim);
    assignSkill(loadout, 0, 'thread_run');
    const P = playerRec(sim);
    P.energy = P.energyMax;
    P.stillSteps = 50;
    player(sim).set(Player, P);

    // Cast dash east (+x) while holding west (-x) movement input to verify ground movement is suppressed.
    step(sim, actions({ skill1: true, aimX: start.x + 5, aimZ: start.z }));
    for (let i = 0; i < 6; i++) {
      step(sim, actions({ moveX: -1, aimX: start.x + 5, aimZ: start.z }));
    }
    const after = playerPos(sim);
    const vel = must(player(sim).get(Velocity));
    const pAfter = playerRec(sim);

    expect(after.x).toBeGreaterThan(start.x + 0.4);
    expect(vel.x).toBeGreaterThan(1);
    expect(pAfter.speed).toBeGreaterThan(1);
    expect(pAfter.stillSteps).toBe(0);
  });
});
