import { expect, test } from 'vitest';
import { HEX_DIRS, hexToWorld } from '../../../src/sim/core';
import { circleFree, moveAndSlidePlayer } from '../../../src/sim/systems/collide';
import { PLAYER } from '../../../src/sim/tuning';
import type { NavGrid } from '../../../src/sim/world/nav';

test('steady pressure into every hex corner stays settled and can reverse', () => {
  const nav: NavGrid = { w: 11, h: 11, walk: new Uint8Array(121), dist: new Uint16Array(121), target: -1 };
  const origin = hexToWorld(5, 5);
  for (let i = 0; i < 6; i++)
    for (const separation of [1, 2]) {
      nav.walk.fill(1);
      const vel = { x: 0, z: 0 };
      for (const dir of [i, (i + separation) % 6]) {
        const offset = HEX_DIRS[1]?.[dir];
        if (!offset) throw Error('Missing hex neighbour');
        const [dc, dr] = offset;
        nav.walk[(5 + dr) * 11 + 5 + dc] = 0;
        const wall = hexToWorld(5 + dc, 5 + dr);
        vel.x += wall.x - origin.x;
        vel.z += wall.z - origin.z;
      }
      const scale = 0.1 / Math.hypot(vel.x, vel.z),
        mx = vel.x * scale,
        mz = vel.z * scale;
      const pos = { ...origin };
      let max = 0;
      for (let tick = 0; tick < 180; tick++) {
        const moved = moveAndSlidePlayer(nav, pos, vel, mx, mz, PLAYER.radius, false);
        if (tick > 20) max = Math.max(max, moved);
      }
      expect(max, `direction ${i} separation ${separation}`).toBeLessThan(0.0001);
      expect(circleFree(nav, pos.x, pos.z, PLAYER.radius - 1e-5)).toBe(true);
      expect(moveAndSlidePlayer(nav, pos, vel, -mx, -mz, PLAYER.radius, false)).toBeGreaterThan(0.09);
    }
});

test('a closing obstacle overlapping a stationary player resolves without a cell jump', () => {
  const nav: NavGrid = {
    w: 11,
    h: 11,
    walk: new Uint8Array(121).fill(1),
    dist: new Uint16Array(121),
    target: -1,
  };
  const centre = hexToWorld(5, 5);
  const wall = hexToWorld(6, 5);
  const pos = { x: (centre.x + wall.x) / 2 - PLAYER.radius / 2, z: centre.z };
  nav.walk[61] = 0;
  const vel = { x: 0, z: 0 };
  expect(circleFree(nav, pos.x, pos.z, PLAYER.radius)).toBe(false);
  const moved = moveAndSlidePlayer(nav, pos, vel, 0, 0, PLAYER.radius, false);
  expect(moved).toBeCloseTo(PLAYER.radius / 2, 4);
  expect(circleFree(nav, pos.x, pos.z, PLAYER.radius - 1e-5)).toBe(true);
  expect(moveAndSlidePlayer(nav, pos, vel, 0, 0, PLAYER.radius, false)).toBeLessThan(1e-5);
});

test('all neighbour masks on even and odd rows keep a moving, dodging or resting body clear', () => {
  const nav: NavGrid = { w: 17, h: 17, walk: new Uint8Array(289), dist: new Uint16Array(289), target: -1 };
  const vel = { x: 0, z: 0 };
  for (const row of [8, 9]) {
    const origin = hexToWorld(8, row);
    for (let mask = 0; mask < 64; mask++) {
      nav.walk.fill(1);
      HEX_DIRS[row & 1]?.forEach(([dc, dr], i) => {
        if (mask & (1 << i)) nav.walk[(row + dr) * nav.w + 8 + dc] = 0;
      });
      for (let angle = 0; angle < 24; angle++) {
        const theta = (Math.PI * angle) / 12;
        const pos = { ...origin };
        for (let tick = 0; tick < 16; tick++) {
          const length = tick === 4 ? 0.65 : tick === 15 ? 0 : 0.095;
          vel.x = Math.cos(theta) * length;
          vel.z = Math.sin(theta) * length;
          const moved = moveAndSlidePlayer(nav, pos, vel, vel.x, vel.z, PLAYER.radius, tick === 4);
          if (moved > length + 0.001 || !circleFree(nav, pos.x, pos.z, PLAYER.radius - 1e-5))
            throw Error(JSON.stringify({ row, mask, angle, tick, pos, moved, length }));
        }
      }
    }
  }
});
