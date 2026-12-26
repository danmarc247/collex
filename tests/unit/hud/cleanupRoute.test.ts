import { expect, test } from 'vitest';
import { createCleanupRoute } from '../../../src/game/hudSync/cleanupRoute';
import { hexToWorld } from '../../../src/sim/core';
import { type NavGrid, updateFlow } from '../../../src/sim/world/nav';
import { pursuitField } from '../../../src/sim/world/pursuit';

test('A wall hides the nearest survivor', () => {
  const w = 30,
    h = 30;
  const nav: NavGrid = {
    w,
    h,
    walk: new Uint8Array(w * h).fill(1),
    dist: new Uint16Array(w * h),
    target: -1,
  };
  for (let r = 0; r < 20; r++) nav.walk[r * w + 14] = 0;
  const me = hexToWorld(13, 10);
  updateFlow(nav, me.x, me.z);
  const route = createCleanupRoute();
  const behind = hexToWorld(15, 10),
    closer = hexToWorld(7, 10);
  expect(route(nav, [behind])).toEqual([]);
  pursuitField(nav);
  const first = route(nav, [behind]);
  expect(first[0]).toEqual(me);
  expect(first.length).toBeLessThanOrEqual(13);
  expect(first.at(-1)?.z).toBeGreaterThan(me.z);
  expect(route(nav, [behind, closer]).at(-1)).toEqual(closer);
  expect(route(nav, [])).toEqual([]);
});
