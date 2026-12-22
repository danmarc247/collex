import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { CAMERA, createCameraRig } from '../../../src/game/camera';

const DEG = THREE.MathUtils.degToRad;
const STEP = 1 / 60;
const sinP = (deg: number) => Math.sin(DEG(deg));
/** Camera x (and z) offset from the focus at the default azimuth and distance. */
const HOME = Math.cos(DEG(50)) * 15.5 * Math.SQRT1_2;

/** Advances the rig in fixed steps with the focus held still. */
function _settle(rig: ReturnType<typeof createCameraRig>, focus: { x: number; z: number }, steps: number) {
  for (let i = 0; i < steps; i++) rig.update(focus, null, STEP, i * STEP);
}
/** Distance from the look-at point implied by the camera height and the pitch of the rig. */
const distanceOf = (rig: ReturnType<typeof createCameraRig>, deg: number) =>
  rig.camera.position.y / sinP(deg);

describe('camera rig: follow, fly-by, shake and named views', () => {
  test('follow smoothing covers about 63 percent of a 10 m jump in 0.08 s', () => {
    const rig = createCameraRig(1);
    rig.snap(0, 0);
    rig.update({ x: 10, z: 0 }, null, 0.04, 0);
    rig.update({ x: 10, z: 0 }, null, 0.04, 0);
    const covered = (rig.camera.position.x - HOME) / 10;
    expect(covered).toBeCloseTo(0.632, 2);
  });

  test('the aim lead is zero: a far pointer does not move the focus', () => {
    const rig = createCameraRig(1);
    rig.snap(10, 10);
    for (let i = 0; i < 600; i++) rig.update({ x: 10, z: 10 }, { x: 40, z: 10 }, STEP, i * STEP);
    expect(rig.camera.position.x).toBeCloseTo(10 + HOME, 2);
  });

  test('fly-by: 2.0 s from 15.5 m out, back on the play view at the zoom goal', () => {
    const rig = createCameraRig(1);
    rig.startFlyby(10, 10);
    rig.update({ x: 10, z: 10 }, null, STEP, 0);
    expect(distanceOf(rig, 50)).toBeGreaterThan(20);
    for (let i = 1; i < 121; i++) rig.update({ x: 10, z: 10 }, null, STEP, i * STEP);
    expect(distanceOf(rig, 50)).toBeCloseTo(15.5, 2);
    expect(rig.azimuth).toBeCloseTo(CAMERA.azimuth, 2);
  });

  test('no fly-by in a fixed view', () => {
    const rig = createCameraRig(1);
    rig.setNamed('top', { x: 5, z: 5 });
    rig.startFlyby(5, 5);
    rig.update({ x: 5, z: 5 }, null, STEP, 0);
    expect(rig.camera.position.y).toBeCloseTo(sinP(89) * 24, 4);
  });

  test('shake offset never exceeds 0.095 m at shake 0.5 and decays to zero within 0.5 s', () => {
    const rig = createCameraRig(1);
    rig.snap(0, 0);
    rig.addShake(0.5);
    rig.update({ x: 0, z: 0 }, null, 0, 0.3);
    const dx = rig.camera.position.x - HOME;
    const dz = rig.camera.position.z - HOME;
    assert(Math.abs(dx) <= 0.095 + 1e-6 && Math.abs(dz) <= 0.095 + 1e-6, 'offset must be at most 0.095 m');
    rig.addShake(1);
    rig.addShake(0.7);
    rig.addShake(0.7);
    for (let i = 0; i < 30; i++) rig.update({ x: 0, z: 0 }, null, STEP, i * STEP);
    expect(rig.camera.position.x).toBeCloseTo(HOME, 6);
  });

  test('added shake caps at 1, so the offset stays within 0.38 m', () => {
    const rig = createCameraRig(1);
    rig.snap(0, 0);
    rig.addShake(0.7);
    rig.addShake(0.7);
    for (let t = 0; t < 1; t += 0.1) {
      rig.update({ x: 0, z: 0 }, null, 0, t);
      assert(Math.abs(rig.camera.position.x - HOME) <= 0.38 + 1e-6, 'offset must be at most 0.38 m');
    }
  });

  test('hero view sits at distance 15, pitch 56 and azimuth 45 degrees', () => {
    const rig = createCameraRig(1);
    rig.setNamed('hero', { x: 5, z: 5 });
    expect(rig.camera.position.y).toBeCloseTo(sinP(56) * 15, 4);
    expect(rig.azimuth).toBeCloseTo(Math.PI / 4, 9);
  });

  test('play restores azimuth 45, pitch 50 and distance 15.5 after a fixed view', () => {
    const rig = createCameraRig(1);
    rig.setNamed('low', { x: 0, z: 0 });
    rig.setNamed('play', { x: 0, z: 0 });
    expect(rig.azimuth).toBeCloseTo(Math.PI / 4, 9);
    expect(rig.camera.position.y).toBeCloseTo(sinP(50) * 15.5, 4);
  });
});

test('shake accumulates from 0.4 to 0.75 and saturates at one', () => {
  const rig = createCameraRig(1);
  rig.snap(0, 0);
  for (const [impulse, total] of [
    [0.4, 0.4],
    [0.35, 0.75],
    [0.35, 1],
  ] as const) {
    rig.addShake(impulse);
    // Sample at the cosine peak without advancing decay.
    rig.update({ x: 0, z: 0 }, null, 0, 0);
    expect(rig.camera.position.z - HOME).toBeCloseTo(0.38 * total ** 2, 6);
  }
});
