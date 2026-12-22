import { expect, test } from 'vitest';
import { hexToWorld } from '../../../src/sim/hex';
import { Tile } from '../../../src/sim/level';
import { buildNav, cellAt, fillField, UNREACHABLE } from '../../../src/sim/nav';
import { hashString } from '../../../src/sim/rng';
import { summarize } from '../../../src/sim/summary';
import { NAV } from '../../../src/sim/tuning';
import { actions, placePlayer, playerPos, refSim, run } from './helpers';

test('Click-to-move unchanged', () => {
  const sim = refSim();
  const level = sim.level;
  const start = hexToWorld(6, 12),
    end = hexToWorld(13, 12);
  for (let row = 10; row <= 14; row++) level.tiles[row * level.w + 9] = Tile.WALL;
  sim.nav = buildNav(level);
  placePlayer(sim, start.x, start.z);
  const field = new Uint16Array(sim.nav.walk.length);
  fillField(sim.nav, cellAt(sim.nav, end.x, end.z), field, UNREACHABLE);
  expect(field[cellAt(sim.nav, start.x, start.z)]).toBe(10 * NAV.straight);
  const input = actions({ moveTo: end });
  run(sim, input, 300);
  expect(input.moveTo).toBeNull();
  const pos = playerPos(sim);
  expect(Math.hypot(pos.x - end.x, pos.z - end.z)).toBeLessThan(0.45);
  // Captured at ddeee04b before extracting the shared descent rule.
  expect(hashString(JSON.stringify(summarize(sim)))).toBe(1884060145);
});
