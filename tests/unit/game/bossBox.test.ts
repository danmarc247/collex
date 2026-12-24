/** openspec: hits-and-bosses-stay-visible, where the boss stands in the picture. */
import { expect, test } from 'vitest';
import type { CameraRig } from '../../../src/game/camera';
import { boxesMeet } from '../../../src/game/hud/screenBox';
import { createBossBox } from '../../../src/game/hudSync/bossBox';
import type { ActiveBoss } from '../../../src/game/hudSync/enemies';
import type { Project } from '../../../src/game/hudSync/project';
import { HUD_SYNC } from '../../../src/game/hudSync/tuning.data';
import { BOSS_MODELS, drawnBossHeight } from '../../../src/game/view/actors/bossSpecs';

const rig = { basis: () => ({ fx: 0, fz: -1, rx: 1, rz: 0 }) } as CameraRig;
const vp = { w: 1000, h: 500 };
const boss = (id: number) => ({ id, x: 2, z: 3 }) as ActiveBoss;
/** 10 px per metre, seen from the front. */
const flat: Project = (_rig, x, y, z) => ({ x: x * 10, y: 100 - y * 10, ok: z < 50 });

test('the box spans the body from the feet to the head', () => {
  const { height, halfWidth } = HUD_SYNC.bossBody;
  expect(createBossBox(flat).read(boss(1), rig, vp)).toEqual({
    left: 20 - halfWidth * 10,
    right: 20 + halfWidth * 10,
    top: 100 - height * 10,
    bottom: 100,
  });
});

test('no boss, or one behind the camera, has no box', () => {
  const box = createBossBox(flat);
  expect(box.read(boss(-1), rig, vp)).toBeNull();
  expect(box.read({ ...boss(1), z: 60 }, rig, vp)).toBeNull();
});

test('every boss fits into the box', () => {
  for (const spec of Object.values(BOSS_MODELS))
    expect(drawnBossHeight(spec, false), spec.id).toBeLessThanOrEqual(HUD_SYNC.bossBody.height);
});

test('two boxes meet when they overlap or come closer than the gap', () => {
  const a = { left: 0, top: 0, right: 10, bottom: 10 };
  const right = { left: 15, top: 0, right: 20, bottom: 10 };
  expect(boxesMeet(a, { ...right, left: 9 })).toBe(true);
  expect(boxesMeet(a, right)).toBe(false);
  expect(boxesMeet(a, right, 6)).toBe(true);
});
