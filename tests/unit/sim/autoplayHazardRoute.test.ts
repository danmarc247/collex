import { expect, test } from 'vitest';
import { createAutoplayBotState, stepAutoplayBot } from '../../../src/sim/ai/autoplayBot';
import { findHexPath } from '../../../src/sim/ai/autoplayBot/paths';
import { hexToWorld } from '../../../src/sim/hex';
import type { NavGrid } from '../../../src/sim/nav';
import { moveCircle } from '../../../src/sim/systems/collide';
import { Position } from '../../../src/sim/traits';
import { must, refSim } from './helpers';

// Two crossings, one on each row. Cells 2 and 7 form a cut across the corridor.
const nav: NavGrid = {
  w: 5,
  h: 2,
  walk: new Uint8Array(10).fill(1),
  dist: new Uint16Array(10),
  target: -1,
};

test('a previous navigation stall cannot force a route through a live vent', () => {
  const path = findHexPath(nav, 0, 4, new Set([7]), new Set([2]));
  expect(path).toContain(7);
  expect(path).not.toContain(2);
  expect(path.at(-1)).toBe(4);
});

test('when both crossings are dangerous the bot still avoids a known obstruction', () => {
  expect(findHexPath(nav, 0, 4, new Set([7]), new Set([2, 7]))).toEqual([1, 2, 3, 4]);
});

test('a safe route around both obstacles takes precedence over a stale shortcut', () => {
  const path = findHexPath(nav, 0, 4, new Set([2]), new Set([5]));
  expect(path).toContain(7);
  expect(path).not.toContain(2);
  expect(path).not.toContain(5);
});

test('seed 23 Sodium Lightbox: leaves a pool beside a wall instead of pushing against the wall', () => {
  const sim = refSim();
  const { nav } = sim;
  const at = { ...must(must(sim.player).get(Position)) };
  // A niche: the straight line out of the pool ends at its back wall, as in the lost attempt.
  for (let i = 0; i < nav.walk.length; i++) {
    const c = hexToWorld(i % nav.w, Math.floor(i / nav.w));
    const isBeside = Math.abs(c.x - at.x) > 1.6 && c.z > at.z - 0.9;
    if (c.z > at.z + 0.9 || isBeside) nav.walk[i] = 0;
  }
  const pool = { x: at.x + 0.2, z: at.z - 0.6, baseRadius: 1.6 };
  sim.act2Hazards = {
    vents: [],
    surge: { activeRadiusScale: 1, phase: 'idle' },
    pools: [{ ...pool, kind: 'molten_sodium', damagePerStep: 0.1, thermalPerStep: 0 }],
  } as unknown as NonNullable<typeof sim.act2Hazards>;
  const player = must(sim.player);
  const bot = createAutoplayBotState();
  for (let tick = 0; tick < 180; tick++) {
    const actions = stepAutoplayBot(sim, bot);
    const pos = must(player.get(Position));
    if (Math.hypot(pos.x - pool.x, pos.z - pool.z) > pool.baseRadius) return;
    moveCircle(nav, pos, actions.moveX * 0.13, actions.moveZ * 0.13, 0.4);
    player.set(Position, pos);
  }
  expect.fail('the player never got out of the pool');
});
