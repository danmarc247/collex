import { expect, test } from 'vitest';
import { hexToWorld } from '../../../src/sim/core';
import { Tile } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { Player, Velocity } from '../../../src/sim/world/traits';
import { actions, must, placePlayer, player, playerPos, refSim } from './helpers';

test.each([
  [0, false],
  [0.26, false],
  [1, false],
  [2.4, false],
  [-2.4, false],
  [2.4, true],
] as const)(
  'a distant floor click behind a solid wall settles at the face (offset %s, held %s)',
  (offset, held) => {
    const sim = refSim();
    for (let row = 1; row < sim.nav.h - 1; row++) {
      for (let col = 14; col <= 17; col++) {
        const wall = row * sim.nav.w + col;
        sim.level.tiles[wall] = Tile.WALL;
        sim.nav.walk[wall] = 0;
      }
    }
    const start = hexToWorld(6, 12);
    const target = hexToWorld(16, 12);
    placePlayer(sim, start.x, start.z);
    const input = actions({ moveTo: { x: target.x, z: target.z + offset, smooth: true } });
    const samples = [];
    for (let i = 0; i < 180; i++) {
      if (held) input.moveTo = { x: target.x, z: target.z + offset + 0.01 * Math.sin(i), smooth: true };
      step(sim, input);
      const p = playerPos(sim);
      const hero = must(player(sim).get(Player));
      if (i > 150) samples.push([p.x, p.z, hero.state, hero.speed]);
    }

    expect(playerPos(sim).x).toBeGreaterThan(start.x + 5);
    expect(input.moveTo).toBeNull();
    expect(must(player(sim).get(Player)).state).toBe('idle');
    expect(must(player(sim).get(Velocity))).toMatchObject({ x: 0, z: 0 });
    expect(
      samples.every(
        ([x, z, state, speed]) =>
          x === playerPos(sim).x && z === playerPos(sim).z && state === 'idle' && speed === 0,
      ),
    ).toBe(true);
    const contactX = playerPos(sim).x;
    input.moveTo = { ...start, smooth: true };
    for (let i = 0; i < 15; i++) step(sim, input);
    expect(playerPos(sim).x).toBeLessThan(contactX - 0.5);
  },
);
