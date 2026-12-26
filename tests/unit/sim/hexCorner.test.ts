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
