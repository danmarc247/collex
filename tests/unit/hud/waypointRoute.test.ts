import { expect, test, vi } from 'vitest';
import { createWaypointRoute } from '../../../src/game/hud/minimap/route';
import { createMinimapFeed } from '../../../src/game/hudSync/minimap';
import { hexToWorld } from '../../../src/sim/core';
import { createSim } from '../../../src/sim/create';
import * as nav from '../../../src/sim/world/nav';
import * as route from '../../../src/sim/world/route';
import { Clock } from '../../../src/sim/world/traits';

const grid = () => ({ w: 64, h: 10, walk: new Uint8Array(640).fill(1) });
const at = (col: number) => hexToWorld(col, 4);
test('40 walking steps use one field and three descents, including two goals in the first frame', () => {
  const cache = createWaypointRoute();
  const map = grid();
  const fill = vi.spyOn(nav, 'fillField');
  const descent = vi.spyOn(route, 'routeBetween');
  try {
    cache.setGoal(at(12));
    cache.setGoal(at(60));
    for (let tick = 0; tick < 40; tick++) {
      const path = cache.read(map, at(2 + tick), tick);
      expect(path.at(-1)).toEqual(at(60));
      expect(fill).toHaveBeenCalledTimes(1);
      expect(descent).toHaveBeenCalledTimes(1 + Math.floor(tick / 15));
    }
    expect(fill.mock.calls[0]?.[1]).toBe(4 * 64 + 60);
    cache.setGoal(null);
    expect(cache.read(map, at(42), 40)).toEqual([]);
  } finally {
    vi.restoreAllMocks();
  }
});
test('a walkability snapshot change immediately replaces an unreachable route', () => {
  const map = grid();
  for (let i = 8; i < map.walk.length; i += map.w) map.walk[i] = 0;
  const cache = createWaypointRoute();
  cache.setGoal(at(40));
  expect(cache.read(map, at(2), 0)).toEqual([]);
  const next = { ...map, walk: map.walk.slice() };
  next.walk[4 * 64 + 8] = 1;
  expect(cache.read(next, at(2), 1)).toEqual([at(2), at(40)]);
});
test('HUD copies walkability on invalidation and reports the simulation tick', () => {
  const sim = createSim({ scene: 'reference', seed: 7 });
  const source = createMinimapFeed();
  try {
    source.begin(sim, [], 0);
    const old = source.feed.grid;
    expect(old?.walk).toEqual(sim.nav.walk);
    expect(old?.walk).not.toBe(sim.nav.walk);
    sim.world.set(Clock, { tick: 9, seed: 7 });
    source.begin(sim, [], 0);
    expect(source.feed.grid).toBe(old);
    expect(source.feed.tick).toBe(9);
    const cell = sim.nav.walk.indexOf(0);
    sim.nav.walk[cell] = 1;
    nav.invalidateFlow(sim.nav);
    source.begin(sim, [], 0);
    expect(old?.walk[cell]).toBe(0);
    expect(source.feed.grid?.walk[cell]).toBe(1);
  } finally {
    sim.world.destroy();
  }
});
