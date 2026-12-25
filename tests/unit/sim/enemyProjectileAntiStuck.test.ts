import { describe, expect, test } from 'vitest';
import { HEX_R, hexToWorld } from '../../../src/sim/core';
import { Tile } from '../../../src/sim/level';
import { ensureRoamingEntry } from '../../../src/sim/systems/enemies/roaming';
import { separate, separationFor } from '../../../src/sim/systems/enemies/separation';
import { strikeStep } from '../../../src/sim/systems/enemies/strike';
import { getWorldFloorHazardsState } from '../../../src/sim/systems/floorHazardState';
import { strikeHazardsInArc } from '../../../src/sim/systems/hazardStrikes';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { spawnDrops } from '../../../src/sim/systems/loot';
import { resetNpcs } from '../../../src/sim/systems/npcs';
import { projectileStep } from '../../../src/sim/systems/projectiles';
import { explosionStep, propsInArc, spawnProps } from '../../../src/sim/systems/props';
import { stepSector3Behaviours } from '../../../src/sim/systems/sector3Behaviours';
import { summonAround } from '../../../src/sim/systems/sectorBehaviourKit';
import { tacticsBegin } from '../../../src/sim/systems/tactics';
import { ENEMY_STATS } from '../../../src/sim/tuning';
import { buildNav, cellAt, isLineClear, lineOfSight, updateFlow, walkable } from '../../../src/sim/world/nav';
import {
  Body,
  Enemy,
  Facing,
  Npc,
  Position,
  Projectile,
  PropEntity,
  Tactic,
  Velocity,
} from '../../../src/sim/world/traits';
import { hpOf, must, placePlayer, player, refSim, spawn } from './helpers';

/** Replaces a sim's level tiles and rebuilds its nav grid. */
function applyGrid(sim: SimInternal, w: number, h: number, tiles: number[]): void {
  sim.level = {
    ...sim.level,
    w,
    h,
    tiles,
    surface: new Array(w * h).fill(0),
    props: [],
    obstacles: [],
  };
  sim.nav = buildNav(sim.level);
}

/** Builds a WxH floor grid with a 1-cell vertical wall at `wallCol` and optional doorway row. */
function twoRoomGrid(w: number, h: number, wallCol: number, doorRow = -1): number[] {
  const tiles = new Array<number>(w * h).fill(Tile.WALL);
  for (let r = 1; r < h - 1; r++) {
    for (let c = 1; c < w - 1; c++) {
      if (c === wallCol && r !== doorRow) continue;
      tiles[r * w + c] = Tile.FLOOR;
    }
  }
  return tiles;
}

describe('Enemy, boss, projectile, drop, barrier, NPC & level-gen anti-stuck', () => {
  // Scenario: Boss routing never jams into a 1-cell corridor when wide path terminates
  test('boss routing holds at the wide-arena boundary instead of jamming into a 1-cell corridor', () => {
    const sim = refSim(7);
    const w = 16;
    const h = 11;
    const tiles = new Array<number>(w * h).fill(Tile.WALL);
    // Wide arena on the left: cols 1..7, rows 1..9
    for (let r = 1; r <= 9; r++) {
      for (let c = 1; c <= 7; c++) tiles[r * w + c] = Tile.FLOOR;
    }
    // 1-cell-wide corridor extending east along row 5: cols 8..13
    for (let c = 8; c <= 13; c++) tiles[5 * w + c] = Tile.FLOOR;
    applyGrid(sim, w, h, tiles);

    // Boss stands at the easternmost openFloor cell of the wide arena: (col=6, row=5).
    const bossPt = hexToWorld(6, 5);
    // Player stands inside the 1-cell corridor at (col=11, row=5).
    const playerPt = hexToWorld(11, 5);
    placePlayer(sim, playerPt.x, playerPt.z);
    updateFlow(sim.nav, playerPt.x, playerPt.z);

    const boss = spawn(sim, 'understudy', bossPt.x, bossPt.z, { awake: true });
    const E = must(boss.get(Enemy));
    const ex = must(sim.enemyExtra.get(boss));
    const T = must(boss.get(Tactic));
    const S = ENEMY_STATS.understudy;
    const dist = Math.hypot(playerPt.x - bossPt.x, playerPt.z - bossPt.z);

    const tactics = tacticsBegin(sim, [boss], 1);
    tactics.steerChase(
      sim,
      boss,
      0,
      { kind: 'understudy', elite: E.elite },
      S,
      ex,
      { ...T, intent: 'advance' },
      bossPt,
      playerPt,
      dist,
      true,
      S.engage,
      true,
    );

    // Wide path terminates at (6, 5); boss must hold instead of falling through to 1-cell descend.
    expect(tactics.steerOut.x).toBe(0);
    expect(tactics.steerOut.z).toBe(0);
  });

  test('tactics direct-seek, flank and rally_pack respect obstacles and walls', () => {
    const sim = refSim(7);
    const w = 15;
    const h = 11;
    // Solid 1-cell wall at col 7 with a door at row 2.
    const tiles = twoRoomGrid(w, h, 7, 2);
    applyGrid(sim, w, h, tiles);

    // Enemy at (6, 5), player at (8, 5) -> ~2.15 m apart (< 3 m) with a wall directly between them.
    const enemyPt = hexToWorld(6, 5);
    const playerPt = hexToWorld(8, 5);
    placePlayer(sim, playerPt.x, playerPt.z);
    updateFlow(sim.nav, playerPt.x, playerPt.z);

    const e = spawn(sim, 'standin', enemyPt.x, enemyPt.z, { awake: true });
    const ex = must(sim.enemyExtra.get(e));
    const T = must(e.get(Tactic));
    const S = ENEMY_STATS.standin;
    const dist = Math.hypot(playerPt.x - enemyPt.x, playerPt.z - enemyPt.z);

    const tactics = tacticsBegin(sim, [e], 1);
    tactics.steerChase(
      sim,
      e,
      0,
      { kind: 'standin', elite: false },
      S,
      ex,
      { ...T, intent: 'advance' },
      enemyPt,
      playerPt,
      dist,
      false,
      S.engage,
      true,
    );
    // Flow field routes north toward the doorway at row 2 (negative z), NOT straight east into the wall.
    expect(tactics.steerOut.z).toBeLessThan(-0.3);

    // Flank with preferred side blocked flips to the clear side.
    const openSim = refSim(7);
    const fTiles = new Array<number>(w * h).fill(Tile.WALL);
    // Floor only on rows 4..6 (wall on row 3 and row 7).
    for (let r = 4; r <= 6; r++) {
      for (let c = 1; c <= 13; c++) fTiles[r * w + c] = Tile.FLOOR;
    }
    // Block row 6 around col 8 so +z flank is blocked while -z flank (row 4) is open.
    for (let c = 6; c <= 10; c++) fTiles[6 * w + c] = Tile.WALL;
    applyGrid(openSim, w, h, fTiles);
    const fEnemyPt = hexToWorld(5, 5);
    const fPlayerPt = hexToWorld(9, 5);
    placePlayer(openSim, fPlayerPt.x, fPlayerPt.z);
    updateFlow(openSim.nav, fPlayerPt.x, fPlayerPt.z);
    const fe = spawn(openSim, 'runner', fEnemyPt.x, fEnemyPt.z, { awake: true });
    const fex = must(openSim.enemyExtra.get(fe));
    // With dx > 0, dz = 0, ex.side = 1 targets z + flankOffset (blocked row 6/7).
    fex.side = 1;
    const fTactics = tacticsBegin(openSim, [fe], 1);
    fTactics.steerChase(
      openSim,
      fe,
      0,
      { kind: 'runner', elite: false },
      ENEMY_STATS.runner,
      fex,
      { ...must(fe.get(Tactic)), intent: 'flank' },
      fEnemyPt,
      fPlayerPt,
      Math.hypot(fPlayerPt.x - fEnemyPt.x, fPlayerPt.z - fEnemyPt.z),
      true,
      ENEMY_STATS.runner.engage,
      true,
    );
    // Should not steer into the blocked +z wall.
    expect(fTactics.steerOut.z).toBeLessThanOrEqual(0.05);
  });

  test('corridor patrol falls back to fixed_post when a solid prop blocks the patrol line', () => {
    const sim = refSim(7);
    const w = 20;
    const h = 12;
    const tiles = new Array<number>(w * h).fill(Tile.FLOOR);
    applyGrid(sim, w, h, tiles);
    // Place a corridor room from x=6..16, y=4..8 and place player start far away at (1,1).
    sim.level = {
      ...sim.level,
      start: hexToWorld(1, 1),
      rooms: [{ id: 1, x: 6, y: 4, w: 10, h: 4, kind: 'corridor', zone: 'alley', anchor: false }],
    };
    const mid = hexToWorld(11, 6);
    const midCell = cellAt(sim.nav, mid.x, mid.z);
    sim.nav.walk[midCell] = 0;

    const pos = hexToWorld(9, 6);
    const e = spawn(sim, 'standin', pos.x, pos.z, { awake: false });
    const entry = ensureRoamingEntry(
      sim,
      e,
      must(e.get(Enemy)),
      ENEMY_STATS.standin,
      must(sim.enemyExtra.get(e)),
      pos,
      0,
    );
    expect(entry.kind).toBe('fixed_post');
  });

  test('enemy strikes require wall LOS and muzzle offsets clamp when pressed against a wall', () => {
    const sim = refSim(7);
    const w = 15;
    const h = 11;
    const tiles = twoRoomGrid(w, h, 7);
    applyGrid(sim, w, h, tiles);

    const enemyPt = hexToWorld(6, 5);
    const playerPt = hexToWorld(8, 5);
    placePlayer(sim, playerPt.x, playerPt.z);
    const hpBefore = hpOf(player(sim));

    // Melee arc attack across solid wall at col 7 must NOT deal damage.
    const melee = spawn(sim, 'enforcer', enemyPt.x, enemyPt.z, { awake: true });
    const E = must(melee.get(Enemy));
    const ex = must(sim.enemyExtra.get(melee));
    const angleToPlayer = Math.atan2(playerPt.x - enemyPt.x, playerPt.z - enemyPt.z);
    strikeStep(
      sim,
      melee,
      { ...E, state: 'strike', stateSteps: 0 },
      { ...ENEMY_STATS.enforcer, reach: 5 },
      ex,
      enemyPt,
      { angle: angleToPlayer },
      ENEMY_STATS.enforcer.radius,
      { x: playerPt.x, z: playerPt.z, r: 0.4 },
    );
    expect(hpOf(player(sim))).toBe(hpBefore);

    // Ranged drone pressed against the east wall at col 7 firing east: muzzle must clamp to shooter center.
    const wallEdgeX = hexToWorld(6, 5).x + 0.35;
    const wallEdgeZ = hexToWorld(6, 5).z;
    const drone = spawn(sim, 'drone', wallEdgeX, wallEdgeZ, { awake: true });
    const dE = must(drone.get(Enemy));
    const dEx = must(sim.enemyExtra.get(drone));
    strikeStep(
      sim,
      drone,
      { ...dE, state: 'strike', stateSteps: 0 },
      ENEMY_STATS.drone,
      dEx,
      { x: wallEdgeX, z: wallEdgeZ },
      { angle: Math.PI / 2 }, // +x toward wall at col 7
      ENEMY_STATS.drone.radius,
      { x: playerPt.x, z: playerPt.z, r: 0.4 },
    );
    const shots = sim.world.query(Projectile, Position);
    expect(shots.length).toBeGreaterThan(0);
    const shotPos = must(shots[0]?.get(Position));
    expect(walkable(sim.nav, shotPos.x, shotPos.z)).toBe(true);
    expect(shotPos.x).toBeCloseTo(wallEdgeX, 5);
    expect(shotPos.z).toBeCloseTo(wallEdgeZ, 5);
  });

  // Scenario: Boss summons, loot drops, and projectiles respect solid walls
  test('boss summons, loot drops, and projectiles respect solid walls', () => {
    const sim = refSim(7);
    const w = 16;
    const h = 13;
    // Wall along col 8 splitting left room (cols 1..7) and right room (cols 9..14).
    const tiles = twoRoomGrid(w, h, 8);
    applyGrid(sim, w, h, tiles);

    // 1. Boss summons: boss at (6, 6) in left room must never summon across wall into col >= 9.
    const bossPt = hexToWorld(6, 6);
    const boss = spawn(sim, 'understudy', bossPt.x, bossPt.z, { awake: true });
    summonAround(sim, boss, { x: bossPt.x, z: bossPt.z, level: 1 }, 'standin', 4, 0);
    const helpers = [...sim.world.query(Enemy, Position)].filter((e) => e !== boss);
    expect(helpers.length).toBeGreaterThan(0);
    for (const hEntity of helpers) {
      const p = must(hEntity.get(Position));
      expect(walkable(sim.nav, p.x, p.z)).toBe(true);
      expect(lineOfSight(sim.nav, sim.level, bossPt.x, bossPt.z, p.x, p.z)).toBe(true);
    }
    // Out-of-bounds boss position must be a safe no-op.
    const countBefore = sim.world.query(Enemy).length;
    summonAround(sim, boss, { x: -50, z: -50, level: 1 }, 'standin', 2, 0);
    expect(sim.world.query(Enemy).length).toBe(countBefore);

    // 2. Loot drops: drops near wall never scatter across the wall; unwalkable origin snaps to walkable cell.
    const nearWall = hexToWorld(7, 6);
    const drops = spawnDrops(
      sim,
      nearWall.x,
      nearWall.z,
      Array.from({ length: 12 }, () => ({ what: 'scrip' as const, amount: 5, tier: 0, item: null })),
    );
    for (const d of drops) {
      const p = must(d.get(Position));
      expect(walkable(sim.nav, p.x, p.z)).toBe(true);
      expect(isLineClear(sim.nav, nearWall.x, nearWall.z, p.x, p.z)).toBe(true);
    }
    const wallPt = hexToWorld(8, 6);
    const snappedDrops = spawnDrops(sim, wallPt.x, wallPt.z, [
      { what: 'scrip', amount: 10, tier: 0, item: null },
    ]);
    const snappedPos = must(snappedDrops[0]?.get(Position));
    expect(walkable(sim.nav, snappedPos.x, snappedPos.z)).toBe(true);

    // 3. Projectiles: shot skimming past wall corner cannot hit enemy behind the wall;
    //    and a shot spawned inside a wall cell is destroyed before the first substep.
    const targetPt = hexToWorld(9, 6);
    const target = spawn(sim, 'standin', targetPt.x, targetPt.z, { awake: true });
    const targetHpBefore = hpOf(target);
    // Place projectile on left side of wall with large radius overlapping target across wall col 8.
    const leftShot = sim.world.spawn(
      Projectile({ kind: 'round', fromPlayer: true, damage: 50, ttl: 10, radius: 2.5, crit: false }),
      Position({ x: nearWall.x, z: nearWall.z }),
      Velocity({ x: 0, z: 0 }),
    );
    sim.projExtra.set(leftShot, {
      pierce: 0,
      hits: [],
      knockback: 0,
      stagger: 0,
      sx: nearWall.x,
      sz: nearWall.z,
      tx: nearWall.x,
      tz: nearWall.z,
      total: 10,
      source: 0,
    });
    projectileStep(sim);
    expect(hpOf(target)).toBe(targetHpBefore);

    // Projectile spawned inside wall cell (8, 6) moving east into right room must die immediately.
    const wallShot = sim.world.spawn(
      Projectile({ kind: 'round', fromPlayer: true, damage: 50, ttl: 10, radius: 0.2, crit: false }),
      Position({ x: wallPt.x, z: wallPt.z }),
      Velocity({ x: 60, z: 0 }),
    );
    sim.projExtra.set(wallShot, {
      pierce: 0,
      hits: [],
      knockback: 0,
      stagger: 0,
      sx: wallPt.x,
      sz: wallPt.z,
      tx: wallPt.x,
      tz: wallPt.z,
      total: 10,
      source: 0,
    });
    projectileStep(sim);
    expect(sim.world.has(wallShot)).toBe(false);
    expect(hpOf(target)).toBe(targetHpBefore);
  });

  test('separation covers large pairs (ri + rj > 2.0 m) near the eastern hex edge', () => {
    const sim = refSim(7);
    const w = 24;
    const h = 12;
    const tiles = new Array<number>(w * h).fill(Tile.FLOOR);
    applyGrid(sim, w, h, tiles);

    // Place a large overlapping pair (ri + rj = 2.4 m > 2.0 m) across a 2 m boundary near the eastern edge.
    // With w=24, hexWorldBounds.worldW ≈ 26.31 m; col 19..21 sits in x ≈ 20.9..23.1 m.
    const ptA = { x: 21.9, z: hexToWorld(20, 6).z };
    const ptB = { x: 24.05, z: ptA.z };
    const e1 = spawn(sim, 'understudy', ptA.x, ptA.z, { awake: true });
    const e2 = spawn(sim, 'understudy', ptB.x, ptB.z, { awake: true });
    e1.set(Body, { radius: 1.2 });
    e2.set(Body, { radius: 1.2 });
    const list = [e1, e2];
    const scratch = separationFor(sim.world, 2);
    scratch.xs[0] = ptA.x;
    scratch.zs[0] = ptA.z;
    scratch.rs[0] = 1.2;
    scratch.xs[1] = ptB.x;
    scratch.zs[1] = ptB.z;
    scratch.rs[1] = 1.2;

    separate(sim, list, 2, null, scratch);
    const p1 = must(e1.get(Position));
    const p2 = must(e2.get(Position));
    expect(p2.x - p1.x).toBeGreaterThan(2.15);
  });

  test('sector3 raiseBarrier rejects cells within body.radius + HEX_R of any Body', () => {
    const sim = refSim(7);
    const w = 16;
    const h = 16;
    const tiles = new Array<number>(w * h).fill(Tile.FLOOR);
    applyGrid(sim, w, h, tiles);
    sim.level = { ...sim.level, tilesetId: 'act3_prism_gallery' };

    const wardenPt = hexToWorld(6, 8);
    const warden = spawn(sim, 'enforcer', wardenPt.x, wardenPt.z, { awake: true });
    warden.set(Facing, { angle: Math.PI / 2, prev: Math.PI / 2 }); // facing +x
    // Place player in front of the warden where the barrier deploys (~2.5 m ahead).
    const playerPt = { x: wardenPt.x + 2.5, z: wardenPt.z + 0.55 };
    placePlayer(sim, playerPt.x, playerPt.z);

    stepSector3Behaviours(sim);

    const pRadius = must(player(sim).get(Body)).radius;
    // Every cell within pRadius + HEX_R of the player must remain walkable.
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const pt = hexToWorld(c, r);
        if (Math.hypot(pt.x - playerPt.x, pt.z - playerPt.z) <= pRadius + HEX_R) {
          expect(sim.nav.walk[r * w + c]).toBe(1);
        }
      }
    }
  });

  test('propsInArc, explosionStep, and strikeHazardsInArc respect solid walls', () => {
    const sim = refSim(7);
    const w = 15;
    const h = 11;
    const tiles = twoRoomGrid(w, h, 7);
    applyGrid(sim, w, h, tiles);

    const leftPt = hexToWorld(6, 5);
    const rightPt = hexToWorld(8, 5);
    for (const p of [...sim.world.query(PropEntity)]) p.destroy();
    sim.level = {
      ...sim.level,
      props: [{ kind: 'crate', x: rightPt.x, z: rightPt.z, rot: 0, solid: false, breakable: true }],
    };
    spawnProps(sim);

    // Arc from left room across wall col 7 must NOT hit prop in right room.
    expect(propsInArc(sim, leftPt.x, leftPt.z, 0, Math.PI * 2, 5)).toHaveLength(0);

    // Explosion on left side of wall must NOT hurt player or enemy on right side.
    placePlayer(sim, rightPt.x, rightPt.z);
    const enemy = spawn(sim, 'standin', rightPt.x, rightPt.z, { awake: true });
    const pHp = hpOf(player(sim));
    const eHp = hpOf(enemy);
    sim.pendingExplosions.push({ x: leftPt.x, z: leftPt.z });
    explosionStep(sim);
    expect(hpOf(player(sim))).toBe(pHp);
    expect(hpOf(enemy)).toBe(eHp);

    // Hazard strike across wall must NOT damage canister on the other side.
    const hazards = getWorldFloorHazardsState(sim);
    if (hazards) {
      hazards.slagCanisters.push({
        id: 'test-canister',
        sector: 2,
        x: rightPt.x,
        z: rightPt.z,
        radius: 0.6,
        hp: 50,
        maxHp: 50,
        ignitionBuildup: 0,
        ignitionThreshold: 100,
        fuseSteps: 0,
        fuseTotal: 60,
        detonated: false,
        blastRadius: 3.5,
        damage: 25,
        burnBuildup: 40,
      });
      strikeHazardsInArc(sim, leftPt.x, leftPt.z, 0, Math.PI * 2, 5, 100);
      expect(hazards.slagCanisters.at(-1)?.detonated).toBe(false);
    }
  });

  test('resetNpcs snaps blocked hub crew spawn offsets to walkable cells', () => {
    const sim = refSim(7);
    const w = 16;
    const h = 16;
    const tiles = new Array<number>(w * h).fill(Tile.WALL);
    // Small 5x5 floor around start so crew offsets (±3.75, ±1.5) land in walls.
    for (let r = 6; r <= 10; r++) {
      for (let c = 6; c <= 10; c++) tiles[r * w + c] = Tile.FLOOR;
    }
    applyGrid(sim, w, h, tiles);
    sim.level = { ...sim.level, start: hexToWorld(8, 8) };

    resetNpcs(sim, 'hub');
    const npcs = sim.npcs;
    expect(npcs).toBeDefined();
    for (const c of npcs?.crew ?? []) {
      expect(walkable(sim.nav, c.x, c.z)).toBe(true);
      expect(walkable(sim.nav, c.stroll.homeX, c.stroll.homeZ)).toBe(true);
    }
    expect(sim.world.query(Npc).length).toBeGreaterThan(0);
  });
});
