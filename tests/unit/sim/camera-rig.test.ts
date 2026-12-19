import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { CAMERA, createCameraRig } from '../../../src/game/camera';

const DEG = THREE.MathUtils.degToRad;
const STEP = 1 / 60;
const sinP = (deg: number) => Math.sin(DEG(deg));
/** Camera x (and z) offset from the focus at the default azimuth and distance. */
const _HOME = Math.cos(DEG(50)) * 15.5 * Math.SQRT1_2;

/** Advances the rig in fixed steps with the focus held still. */
function settle(rig: ReturnType<typeof createCameraRig>, focus: { x: number; z: number }, steps: number) {
  for (let i = 0; i < steps; i++) rig.update(focus, null, STEP, i * STEP);
}
/** Distance from the look-at point implied by the camera height and the pitch of the rig. */
const distanceOf = (rig: ReturnType<typeof createCameraRig>, deg: number) =>
  rig.camera.position.y / sinP(deg);

describe('camera rig: placement and defaults', () => {
  test('default placement: snapped to (10, 10) the camera stands at (17.05, 11.87, 17.05)', () => {
    const rig = createCameraRig(16 / 9);
    rig.snap(10, 10);
    const p = rig.camera.position;
    expect(p.x).toBeCloseTo(17.05, 1);
    expect(p.y).toBeCloseTo(11.87, 1);
    expect(p.z).toBeCloseTo(17.05, 1);
    const toFocus = new THREE.Vector3(10, 0.9, 10).sub(p).normalize();
    expect(rig.camera.getWorldDirection(new THREE.Vector3()).dot(toFocus)).toBeCloseTo(1, 6);
  });

  test('aspect follows the window', () => {
    const rig = createCameraRig(1);
    rig.resize(1600 / 900);
    expect(rig.camera.aspect).toBeCloseTo(1.778, 3);
    expect(rig.camera.fov).toBe(46);
  });

  test('camera height and horizontal offset at the zoom distances of the table', () => {
    const rig = createCameraRig(1);
    rig.snap(0, 0);
    settle(rig, { x: 0, z: 0 }, 600);
    expect(rig.camera.position.y).toBeCloseTo(11.87, 2);
    expect(Math.hypot(rig.camera.position.x, rig.camera.position.z)).toBeCloseTo(9.96, 1);
  });

  test('look-at height is 0.9 m at any pitch', () => {
    const rig = createCameraRig(1);
    rig.setNamed('hero', { x: 5, z: 5 });
    const toTarget = new THREE.Vector3(5, 0.9, 5).sub(rig.camera.position).normalize();
    expect(rig.camera.getWorldDirection(new THREE.Vector3()).dot(toTarget)).toBeCloseTo(1, 6);
  });
});

describe('camera rig: rotation, pitch and zoom', () => {
  test('key rotation accumulates 1.9 rad per second', () => {
    const rig = createCameraRig(1);
    const start = rig.azimuth;
    for (let i = 0; i < 60; i++) rig.rotate(CAMERA.turnRate * STEP);
    expect(rig.azimuth - start).toBeCloseTo(1.9, 1);
  });

  test('azimuth wraps modulo a full turn', () => {
    const rig = createCameraRig(1);
    rig.rotate(6.2 - rig.azimuth);
    rig.rotate(0.2);
    expect(rig.azimuth).toBeCloseTo(0.1168, 3);
  });

  test('pitch clamps to 78 and 36 degrees', () => {
    const rig = createCameraRig(1);
    rig.rotate(0, 2.0);
    rig.snap(0, 0);
    expect(rig.camera.position.y).toBeCloseTo(sinP(78) * 15.5, 4);
    rig.rotate(0, -2.0);
    rig.snap(0, 0);
    expect(rig.camera.position.y).toBeCloseTo(sinP(36) * 15.5, 4);
  });

  test('zoom steps of 1.4 m clamp between 9 m and 25 m', () => {
    const rig = createCameraRig(1);
    rig.zoom(3);
    settle(rig, { x: 0, z: 0 }, 120);
    expect(distanceOf(rig, 50)).toBeCloseTo(19.7, 1);
    rig.zoom(20);
    settle(rig, { x: 0, z: 0 }, 600);
    expect(distanceOf(rig, 50)).toBeCloseTo(25, 2);
    rig.zoom(-40);
    settle(rig, { x: 0, z: 0 }, 600);
    expect(distanceOf(rig, 50)).toBeCloseTo(9, 2);
  });

  test('zoom eases with a 0.1 s time constant: 63 percent of a 5.6 m change after 0.1 s', () => {
    const rig = createCameraRig(1);
    rig.zoom(4);
    rig.update({ x: 0, z: 0 }, null, 0.05, 0);
    rig.update({ x: 0, z: 0 }, null, 0.05, 0);
    const covered = (distanceOf(rig, 50) - 15.5) / 5.6;
    expect(covered).toBeCloseTo(0.632, 2);
  });

  test('fixed views ignore zoom', () => {
    const rig = createCameraRig(1);
    rig.setNamed('top', { x: 0, z: 0 });
    rig.zoom(5);
    settle(rig, { x: 0, z: 0 }, 300);
    expect(rig.camera.position.y).toBeCloseTo(sinP(89) * 24, 4);
  });
});

describe('camera rig: pointer aim and basis', () => {
  test('the centre of the screen aims near the player, pulled back by 0.9 / tan(50 degrees)', () => {
    const rig = createCameraRig(1);
    rig.snap(10, 10);
    const out = { x: 0, z: 0 };
    assert(rig.groundPoint(0, 0, out), 'the centre ray must meet the ground');
    const sh = (0.9 / Math.tan(DEG(50))) * Math.SQRT1_2;
    expect(Math.hypot(out.x - (10 - sh), out.z - (10 - sh))).toBeLessThan(1.5);
  });

  test('a pointer above the horizon in the low view has no ground point', () => {
    const rig = createCameraRig(1);
    rig.setNamed('low', { x: 0, z: 0 });
    assert(!rig.groundPoint(0, 1, { x: 0, z: 0 }), 'the sky must not give a ground point');
  });

  test('screen up follows the azimuth: at 90 degrees forward is -x', () => {
    const rig = createCameraRig(1);
    rig.rotate(Math.PI / 4);
    const b = rig.basis();
    expect(b.fx).toBeCloseTo(-1, 6);
    expect(b.fz).toBeCloseTo(0, 6);
    expect(b.rz).toBeCloseTo(-1, 6);
  });
});
