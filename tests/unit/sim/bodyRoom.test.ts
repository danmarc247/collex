/** Every enemy gets through every way the flow field uses (Collex-hwbs). */
import { describe, expect, test } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { ENEMY_INERTIA_PROFILES, stepEnemyHexMove } from '../../../src/sim/ai/enemyLocomotion';
import { freeSteps, roomySteps, terrainRadius } from '../../../src/sim/bodyRoom';
import { HEX_DIRS, hexToWorld } from '../../../src/sim/hex';
import { cellAt, descend, fillField, UNREACHABLE } from '../../../src/sim/nav';
import { createRng } from '../../../src/sim/rng';
import type { NavGrid } from '../../../src/sim/sim';
import { step } from '../../../src/sim/step';
import { circleFree } from '../../../src/sim/systems/collide';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { endZoneRun } from '../../../src/sim/systems/zoneRuns';
import { Health, Position, Run } from '../../../src/sim/traits';
import { ENEMY, ENEMY_STATS } from '../../../src/sim/tuning';
import { deployZone, enemiesOf } from '../fixtures/campaignRun';
import { makeSim, must } from './helpers';

const W = 21;
const H = 21;

/** An open room with a wall around it; `blocked` cells are cover or inner walls. */
function room(blocked: (col: number, row: number) => boolean): NavGrid {
  const walk = new Uint8Array(W * H);
  for (let row = 1; row < H - 1; row++)
    for (let col = 1; col < W - 1; col++) walk[row * W + col] = blocked(col, row) ? 0 : 1;
  return { w: W, h: H, walk, dist: new Uint16Array(W * H).fill(UNREACHABLE), target: -1 };
}

const BODIES = Object.values(ENEMY_INERTIA_PROFILES).flatMap((p) => [
  { name: p.id, profile: p, radius: p.radius },
  { name: `elite ${p.id}`, profile: p, radius: p.radius * ENEMY.eliteRadius },
]);

/** Walks along the field to its goal. False when the body does not arrive. */
function arrives(nav: NavGrid, body: (typeof BODIES)[number], from: number, goal: number): boolean {
  const at = hexToWorld(from % W, Math.floor(from / W));
  const profile = { ...body.profile, radius: body.radius };
  const dir = { x: 0, z: 0 };
  let v = { vx: 0, vz: 0 };
  for (let i = 0; i < 60 * 60; i++) {
    if (cellAt(nav, at.x, at.z) === goal) return true;
    if (!descend(nav, nav.dist, at.x, at.z, dir)) return false;
    const r = stepEnemyHexMove(at.x, at.z, v.vx, v.vz, dir.x, dir.z, profile, nav);
    at.x = r.x;
    at.z = r.z;
    v = r;
  }
  return false;
}

/** True when a way without a narrow gap leads from the cell to the goal. */
function hasRoom(nav: NavGrid, from: number, goal: number, field = nav.dist): boolean {
  const { w } = nav;
  for (let c = from, i = 0; i < nav.walk.length; i++) {
    if (c === goal) return true;
    const row = Math.floor(c / w);
    const col = c % w;
    const steps = roomySteps(freeSteps(nav, col, row));
    const down = (HEX_DIRS[row & 1] ?? [])
      .filter((_, d) => steps & (1 << d))
      .map(([dc, dr]) => (row + dr) * w + col + dc)
      .find((n) => (field[n] ?? 0) < (field[c] ?? 0));
    if (down === undefined) return false;
    c = down;
  }
  return false;
}

const cell = (col: number, row: number) => row * W + col;

describe('body room', () => {
  test.each(BODIES)('$name goes around a gap of one cell between walls', (body) => {
    // The direct way is one cell wide, the wide door is farther up.
    const nav = room((col, row) => row === 10 && col !== 10 && col > 3);
    const goal = cell(10, 14);
    fillField(nav, goal, nav.dist, 200);
    expect(arrives(nav, body, cell(10, 6), goal)).toBe(true);
  });

  test.each(BODIES)('$name goes around a corner through cover', (body) => {
    const nav = room(
      (col, row) => (row === 10 && col > 4 && col % 2 === 0) || (col === 5 && row > 11 && row < 16),
    );
    const goal = cell(14, 13);
    fillField(nav, goal, nav.dist, 200);
    expect(arrives(nav, body, cell(12, 6), goal)).toBe(true);
  });

  test('every enemy reaches the goal from every cell with a way, in rooms full of cover', () => {
    const stuck: string[] = [];
    let ways = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const rng = createRng(seed);
      const share = 0.08 + 0.3 * rng.next();
      const cover = new Set<number>();
      for (let i = 0; i < W * H; i++) if (rng.next() < share) cover.add(i);
      const goal = cell(10, 10);
      cover.delete(goal);
      const nav = room((col, row) => cover.has(cell(col, row)));
      fillField(nav, goal, nav.dist, 400);
      for (let from = seed % 7; from < W * H; from += 7) {
        if (nav.walk[from] !== 1 || !hasRoom(nav, from, goal)) continue;
        for (const body of BODIES) {
          ways++;
          if (!arrives(nav, body, from, goal)) stuck.push(`room ${seed}: ${body.name} from ${from}`);
        }
      }
    }
    expect(ways).toBeGreaterThan(1000);
    expect(stuck.length, `of ${ways}: ${stuck.slice(0, 8).join('; ')}`).toBe(0);
  });

  test('a normal body stands free in the middle of a cell with cover on both sides', () => {
    const nav = room((col, row) => row === 10 && (col === 9 || col === 11));
    const { x, z } = hexToWorld(10, 10);
    for (const body of BODIES)
      expect(circleFree(nav, x, z, terrainRadius(body.radius)), body.name).toBe(true);
  });

  test('an enemy behind a gap comes up to it and waits there', () => {
    // A closed room of cover around (10, 5) with one opening towards the goal that is too narrow.
    const nav = room((col, row) => row === 8 || (row === 7 && col !== 10));
    nav.walk[cell(10, 8)] = 1;
    const goal = cell(10, 14);
    fillField(nav, goal, nav.dist, 200);
    const from = cell(4, 3);
    expect(nav.dist[from]).toBeLessThan(UNREACHABLE);
    expect(hasRoom(nav, from, goal)).toBe(false);
    const at = hexToWorld(4, 3);
    const dir = { x: 0, z: 0 };
    let v = { vx: 0, vz: 0 };
    for (let i = 0; i < 1200 && descend(nav, nav.dist, at.x, at.z, dir); i++) {
      const r = stepEnemyHexMove(at.x, at.z, v.vx, v.vz, dir.x, dir.z, ENEMY_INERTIA_PROFILES.standin, nav);
      at.x = r.x;
      at.z = r.z;
      v = r;
    }
    const gap = hexToWorld(10, 7);
    expect(Math.hypot(at.x - gap.x, at.z - gap.z)).toBeLessThan(1.2);
  });

  test('hits keep the real width, bosses keep it against walls too', () => {
    expect(terrainRadius(ENEMY_STATS.enforcer.radius)).toBeLessThan(ENEMY_STATS.enforcer.radius);
    expect(terrainRadius(ENEMY_STATS.understudy.radius)).toBe(ENEMY_STATS.understudy.radius);
  });

  // The two places where the campaign measurement found enforcers that never moved again.
  test.each([
    ['synaptic_cortex', 17, { x: 131.52, z: 43.3 }],
    ['splintered_web', 15, { x: 138.94, z: 130.67 }],
  ])('enforcers walk past the corner in %s', (zoneId, sectorsCleared, corner) => {
    const sim = makeSim({ seed: 7, scene: 'hub' });
    sim.world.set(Run, { ...must(sim.world.get(Run)), sectorsCleared });
    endZoneRun(sim, zoneId);
    deployZone(sim, zoneId);
    for (const e of enemiesOf(sim)) e.destroy();
    const { nav } = sim;
    const player = must(sim.player);
    const placeOf = (c: number) => hexToWorld(c % nav.w, Math.floor(c / nav.w));
    const fromCorner = (c: number) => Math.hypot(placeOf(c).x - corner.x, placeOf(c).z - corner.z);
    // Everything that is connected to the open floor beside the corner.
    const cells = [...nav.walk.keys()].filter((c) => nav.walk[c] === 1 && fromCorner(c) < 9);
    const stuck: string[] = [];
    let ways = 0;
    for (const stand of cells.filter((c, i) => i % 9 === 0 && fromCorner(c) > 6)) {
      const field = new Uint16Array(nav.walk.length);
      fillField(nav, stand, field, 200);
      for (const from of cells.filter((c, i) => i % 5 === 0 && fromCorner(c) < 4)) {
        if (!hasRoom(nav, from, stand, field)) continue;
        ways++;
        const at = placeOf(from);
        const enforcer = spawnEnemy(sim, 'enforcer', at.x, at.z, {
          pack: 9999,
          elite: false,
          level: 1,
          awake: true,
        });
        const place = placeOf(stand);
        let near = Number.POSITIVE_INFINITY;
        for (let i = 0; i < 60 * 25 && near > 3; i++) {
          player.set(Position, { ...place });
          player.set(Health, { hp: 1e6, max: 1e6 });
          step(sim, noActions());
          const now = must(enforcer.get(Position));
          near = Math.min(near, Math.hypot(now.x - place.x, now.z - place.z));
        }
        if (near > 3) stuck.push(`${from} to ${stand}`);
        enforcer.destroy();
      }
    }
    expect(ways).toBeGreaterThan(10);
    expect(stuck, `${stuck.length} of ${ways}`).toEqual([]);
  });
});

import { bossDirection } from '../../../src/sim/bossRoute';
import { invalidateFlow, updateFlow } from '../../../src/sim/nav';

test('large enemies detour around a one-cell doorway and refresh the route when cover breaks', () => {
  const nav = room((col, row) => col === 10 && row < 15 && row !== 8);
  const goal = hexToWorld(15, 8);
  updateFlow(nav, goal.x, goal.z);
  const pos = hexToWorld(5, 8);
  const dir = { x: 0, z: 0 };
  let crossed = false;
  for (let i = 0; i < 400 && Math.hypot(goal.x - pos.x, goal.z - pos.z) > 1; i++) {
    if (!bossDirection(nav, pos.x, pos.z, dir)) break;
    pos.x += 0.1 * dir.x;
    pos.z += 0.1 * dir.z;
    if (cellAt(nav, pos.x, pos.z) % W === 10) {
      expect(pos.z).toBeGreaterThan(hexToWorld(10, 14).z);
      crossed = true;
    }
  }
  expect(crossed).toBe(true);
  expect(Math.hypot(goal.x - pos.x, goal.z - pos.z)).toBeLessThan(1.1);
  nav.walk[6 * W + 10] = 1;
  nav.walk[7 * W + 10] = 1;
  nav.walk[9 * W + 10] = 1;
  nav.walk[10 * W + 10] = 1;
  invalidateFlow(nav);
  expect(nav.bossRoute).toBeUndefined();
  updateFlow(nav, goal.x, goal.z);
  const start = hexToWorld(5, 8);
  expect(bossDirection(nav, start.x, start.z, dir)).toBe(true);
  expect(dir.x).toBeCloseTo(1);
});

test('a boss approaches a player behind a gap from its own room, past a pocket it cannot enter', () => {
  // A wall with a one-cell gap. Behind it stands the player, next to an open pocket.
  const nav = room((col, row) => (col === 10 && row !== 8) || (col > 14 && row > 10));
  const player = hexToWorld(12, 8);
  updateFlow(nav, player.x, player.z);
  const pos = hexToWorld(4, 15);
  const dir = { x: 0, z: 0 };
  for (let i = 0; i < 200 && bossDirection(nav, pos.x, pos.z, dir); i++) {
    pos.x += 0.1 * dir.x;
    pos.z += 0.1 * dir.z;
  }
  const { x, z } = hexToWorld(8, 8);
  expect(Math.hypot(pos.x - x, pos.z - z)).toBeLessThan(1.5);
});
