import { expect, test } from 'vitest';
import { hexToWorld } from '../../../src/sim/core';
import { Tile } from '../../../src/sim/level';
import { hurtPlayer } from '../../../src/sim/systems/combat';
import { enterLevel } from '../../../src/sim/systems/flowState';
import { checkTravel } from '../../../src/sim/systems/waypointTravel';
import { actions, placePlayer, playerPos, refSim, run, spawn } from './helpers';

function trip() {
  const sim = refSim();
  const w = 42,
    h = 12;
  const start = hexToWorld(4, 6),
    goal = hexToWorld(34, 6);
  enterLevel(
    sim,
    {
      ...sim.level,
      w,
      h,
      tiles: Array(w * h).fill(Tile.FLOOR),
      surface: Array(w * h).fill(1),
      props: [],
      start,
    },
    'reference',
    0,
  );
  placePlayer(sim, start.x, start.z);
  const input = actions({ moveTo: goal, waypointTravel: true });
  return { sim, input, goal, start };
}
test('crosses 30 clear hexes and releases the travel order on arrival', () => {
  const { sim, input, goal } = trip();
  run(sim, input, 260);
  const pos = playerPos(sim);
  expect(Math.hypot(pos.x - goal.x, pos.z - goal.z)).toBeLessThanOrEqual(0.45);
  expect(input.moveTo).toBeNull();
  expect(input.waypointTravel).toBeFalsy();
});
test('a newly awake enemy stops travel before the next movement step', () => {
  const { sim, input, start } = trip();
  run(sim, input, 3);
  spawn(sim, 'standin', start.x + 8, start.z, { awake: true });
  run(sim, input, 1);
  expect(input.moveTo).toBeNull();
  expect(input.waypointTravel).toBeFalsy();
});
test.each([{ moveX: 1 }, { attack: true }, { dodge: true }, { interact: true }])(
  'manual input %o cancels automatic travel',
  (controls) => {
    const { sim, input } = trip();
    run(sim, Object.assign(input, controls), 1);
    expect(input.moveTo).toBeNull();
    expect(input.waypointTravel).toBeFalsy();
  },
);

test('a player hit interrupts travel even with no nearby enemy', () => {
  const { sim, input, start } = trip();
  run(sim, input, 3);
  expect(hurtPlayer(sim, 10, start.x - 12, start.z, 0, null)).toBe(true);
  checkTravel(sim, input);
  expect(input.moveTo).toBeNull();
});
