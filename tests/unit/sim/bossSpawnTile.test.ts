/** The Zone boss enters on floor it fits on and can walk to the player from. */
import { describe, expect, test } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { freeSteps } from '../../../src/sim/bodyRoom';
import { bossDirection } from '../../../src/sim/bossRoute';
import { hexToWorld } from '../../../src/sim/hex';
import { cellAt, updateFlow } from '../../../src/sim/nav';
import { createRng } from '../../../src/sim/rng';
import { step } from '../../../src/sim/step';
import { circleFree } from '../../../src/sim/systems/collide';
import { getCachedWalkableTiles } from '../../../src/sim/systems/flowState';
import { selectBossSpawnTile, walkableTilesFromNavGrid } from '../../../src/sim/systems/sectorClearance';
import { Position } from '../../../src/sim/traits';
import { ENEMY_STATS } from '../../../src/sim/tuning';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';
import { deployZone, descend, descentOf, killAll, summonBoss } from '../fixtures/campaignRun';
import { makeSim, must } from './helpers';

const SEEDS = [7, 11, 23];
const RADIUS = ENEMY_STATS.understudy.radius;
const zones = ROUTE.flatMap(({ depth, zones }) => zones.map(({ id }) => [id, depth] as const));

/** A map drawn in rows: `.` is floor. Every second row is shifted by half a cell. */
function tilesOf(rows: string[]) {
  const w = must(rows[0]).length;
  const walk = Uint8Array.from(rows.join(''), (c) => (c === '.' ? 1 : 0));
  return walkableTilesFromNavGrid({ w, h: rows.length, walk });
}

describe('the tile of the Zone boss', () => {
  test('a corridor at the right distance loses against an open room behind it', () => {
    const wall = '#'.repeat(32);
    const hall = `#${'.'.repeat(29)}##`;
    const closed = `${'#'.repeat(14)}................##`;
    const tiles = tilesOf([wall, closed, closed, hall, hall, ...Array(6).fill(closed), wall]);
    const at = selectBossSpawnTile(tiles, hexToWorld(1, 3));
    expect(at.col).toBeGreaterThanOrEqual(14);
    expect(at.usedFallback).toBe(false);
  });

  test('an open room no way leads to is not used', () => {
    const rows = [
      '##############################',
      '#.............########.......#',
      '#.............########.......#',
      '#.............########.......#',
      '#.............########.......#',
      '##############################',
    ];
    const at = selectBossSpawnTile(tilesOf(rows), hexToWorld(12, 2));
    expect(at.col).toBeLessThan(14);
    expect(at.distanceM).toBeGreaterThanOrEqual(8);
  });

  test('a level of corridors alone still gets its boss, always on the same tile', () => {
    const hall = `#${'.'.repeat(18)}#`;
    const tiles = tilesOf(['#'.repeat(20), hall, hall, '#'.repeat(20)]);
    const at = selectBossSpawnTile(tiles, hexToWorld(1, 1));
    expect(at.distanceM).toBeGreaterThanOrEqual(8);
    expect(selectBossSpawnTile([...tiles].reverse(), hexToWorld(1, 1))).toEqual(at);
  });
});

describe.each(zones)('%s', (zoneId, depth) => {
  test.each(SEEDS)('seed %i: the boss has room and a way to the player from anywhere', (seed) => {
    const sim = makeSim({ scene: 'hub', seed, depth, save: saveAt(depth, { cleared: 2 }) });
    deployZone(sim, zoneId);
    for (let d = must(descentOf(sim)); d.currentFloor < d.totalFloors; d = must(descentOf(sim))) {
      killAll(sim);
      step(sim, noActions());
      descend(sim);
    }
    const { nav } = sim;
    const tiles = getCachedWalkableTiles(sim);
    const rng = createRng(seed);
    const bad: string[] = [];
    const check = (from: { x: number; z: number }, at: { x: number; z: number }) => {
      const cell = cellAt(nav, at.x, at.z);
      const why = [];
      if (!circleFree(nav, at.x, at.z, RADIUS)) why.push('does not fit');
      if (freeSteps(nav, cell % nav.w, Math.floor(cell / nav.w)) !== 63) why.push('blocked neighbour');
      if (Math.hypot(at.x - from.x, at.z - from.z) < 8) why.push('too near');
      updateFlow(nav, from.x, from.z);
      if (!bossDirection(nav, at.x, at.z, { x: 0, z: 0 })) {
        // Also false at the goal: the player stands in a corridor and the boss at its mouth.
        const routes = [...must(nav.bossRoute).byArea.values()];
        if (!routes.some((route) => route.dist[cell] === 0)) why.push('no way to the player');
      }
      if (why.length) bad.push(`${from.x.toFixed(1)}/${from.z.toFixed(1)}: ${why.join(', ')}`);
    };
    // The last enemy may fall anywhere the player can walk to from the entry.
    updateFlow(nav, sim.level.start.x, sim.level.start.z);
    const reachable = tiles.filter((t) => (nav.dist[cellAt(nav, t.x, t.z)] ?? 0xffff) < 0xffff);
    for (let i = 0; i < 40; i++) {
      const from = must(reachable[Math.floor(rng.next() * reachable.length)]);
      check(from, selectBossSpawnTile(tiles, from));
    }
    const player = { ...must(must(sim.player).get(Position)) };
    const boss = must(summonBoss(sim).get(Position));
    check(player, boss);
    expect(bad.join('\n')).toBe('');
  });
});
