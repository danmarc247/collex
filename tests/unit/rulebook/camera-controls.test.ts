import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { type Bindings, createInput, DEFAULT_BINDINGS, type InputState } from '../../../src/engine/input';
import { CAMERA, createCameraRig } from '../../../src/game/camera';
import { applyCameraInput } from '../../../src/game/game/playerInput';
import { rimAngle, toRadar } from '../../../src/game/hud/minimap/geometry';
import { FINALE_CHAIR } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { actions, equipWeapon, invulnerable, makeSim, spawn } from '../sim/helpers';

// Spec: openspec/changes/gameplay-rulebook/specs/camera-controls/spec.md
// Node only: the rig and the input layer are driven directly, with a bare EventTarget standing in
// for window and the canvas (same approach as tests/unit/sim/camera-input.test.ts).

const DEG = THREE.MathUtils.degToRad;
const STEP = 1 / 60;
const sinP = (deg: number) => Math.sin(DEG(deg));
/** Camera x (and z) offset from the focus on the default play view (azimuth 45, pitch 50, 15.5 m). */
const HOME = Math.cos(DEG(50)) * 15.5 * Math.SQRT1_2;

type Rig = ReturnType<typeof createCameraRig>;

/** Advances the rig in fixed steps with the focus held still. Returns the time after the last step. */
function settle(rig: Rig, focus: { x: number; z: number }, steps: number, t0 = 0): number {
  let t = t0;
  for (let i = 0; i < steps; i++) {
    rig.update(focus, null, STEP, t);
    t += STEP;
  }
  return t;
}
/** Distance from the look-at point implied by the camera height and the pitch of the play view. */
const distanceOf = (rig: Rig, deg = 50) => rig.camera.position.y / sinP(deg);
/** The point on the y = 0.9 plane that the camera is looking at. */
function lookPoint(rig: Rig): THREE.Vector3 {
  const p = rig.camera.position;
  const d = rig.camera.getWorldDirection(new THREE.Vector3());
  return p.clone().addScaledVector(d, (CAMERA.lookAtY - p.y) / d.y);
}
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// ---- input harness -------------------------------------------------------------------------------

const win = new EventTarget();
const body = {};

function evt(type: string, props: Record<string, unknown> = {}, cancelable = false): Event {
  const e = new Event(type, { cancelable });
  for (const [k, v] of Object.entries(props)) Object.defineProperty(e, k, { value: v });
  return e;
}
const key = (code: string, extra: Record<string, unknown> = {}, cancelable = false) =>
  evt('keydown', { code, repeat: false, ...extra }, cancelable);

let target: EventTarget;
let input: InputState | null = null;

function make(bindings: Bindings = DEFAULT_BINDINGS): InputState {
  input = createInput(target as unknown as HTMLElement, bindings);
  return input;
}

beforeEach(() => {
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', { activeElement: body, body });
  target = Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 }),
  });
});
afterEach(() => {
  input?.dispose();
  input = null;
  vi.unstubAllGlobals();
});

// ---- Requirement: Camera frame and defaults ------------------------------------------------------

describe('Requirement: Camera frame and defaults', () => {
  test('Default placement: snapped to (10, 10) the camera stands at (17.05, 11.87, 17.05) plus or minus 0.02 and looks at (10, 0.9, 10)', () => {
    const rig = createCameraRig(16 / 9);
    rig.snap(10, 10);
    const p = rig.camera.position;
    expect(Math.abs(p.x - 17.05)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(p.y - 11.87)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(p.z - 17.05)).toBeLessThanOrEqual(0.02);
    const toFocus = new THREE.Vector3(10, 0.9, 10).sub(p).normalize();
    expect(rig.camera.getWorldDirection(new THREE.Vector3()).dot(toFocus)).toBeCloseTo(1, 6);
  });

  test('Aspect ratio follows the window: resized to 1600 by 900 gives aspect 1.778', () => {
    const rig = createCameraRig(1);
    rig.resize(1600 / 900);
    expect(Math.abs(rig.camera.aspect - 1.778)).toBeLessThanOrEqual(0.0005);
  });

  test('Snap in test mode: the camera lands on the start point at once, without smoothing', () => {
    const rig = createCameraRig(1);
    rig.snap(20, -5);
    expect(Math.abs(rig.camera.position.x - (20 + HOME))).toBeLessThan(1e-6);
    expect(Math.abs(rig.camera.position.z - (-5 + HOME))).toBeLessThan(1e-6);
    expect(rig.camera.position.y).toBeCloseTo(sinP(50) * 15.5, 6);
  });

  test('Look-at height: the look-at point is at y 0.9 for every named view and for pitches 36, 50 and 78 degrees', () => {
    const rig = createCameraRig(1);
    for (const name of ['hero', 'top', 'low', 'play'] as const) {
      rig.setNamed(name, { x: 5, z: 5 });
      const toTarget = new THREE.Vector3(5, 0.9, 5).sub(rig.camera.position).normalize();
      expect(rig.camera.getWorldDirection(new THREE.Vector3()).dot(toTarget)).toBeCloseTo(1, 6);
    }
    for (const deg of [36, 50, 78]) {
      rig.setNamed('play', { x: 5, z: 5 });
      rig.rotate(0, DEG(deg) - CAMERA.pitch);
      rig.snap(5, 5);
      const toTarget = new THREE.Vector3(5, 0.9, 5).sub(rig.camera.position).normalize();
      expect(rig.camera.getWorldDirection(new THREE.Vector3()).dot(toTarget)).toBeCloseTo(1, 6);
    }
  });
});

// ---- Requirement: Fly-by on entering a sector ----------------------------------------------------

describe('Requirement: Fly-by on entering a sector', () => {
  test('the last arrival frames the entire dial before settling on the player', () => {
    const rig = createCameraRig(1);
    const hero = { x: FINALE_CHAIR.x, z: FINALE_CHAIR.z + 12 };
    rig.previewFlybyStart(hero.x, hero.z, 'finale');
    const before = rig.camera.position.clone();
    rig.startFlyby(hero.x, hero.z, 'finale');
    expect(before.distanceTo(rig.camera.position)).toBeLessThan(0.001);
    expect(lookPoint(rig).z).toBeCloseTo(FINALE_CHAIR.z);
    expect(lookPoint(rig).x).toBeCloseTo(FINALE_CHAIR.x);
    expect(rig.view.distance).toBeCloseTo(30);
    expect(rig.view.pitch).toBeCloseTo(1.18);
    expect(rig.azimuth).toBeCloseTo(0);
    settle(rig, hero, 180);
    expect(lookPoint(rig).z).toBeCloseTo(hero.z);
    expect(rig.view.distance).toBeCloseTo(CAMERA.distance);
    expect(rig.view.pitch).toBeCloseTo(CAMERA.pitch);
    expect(rig.azimuth).toBeCloseTo(CAMERA.azimuth);
  });

  test('Fly-by length: a quarter turn from further out and steeper to the play view in 2.2 s', () => {
    const rig = createCameraRig(1);
    rig.startFlyby(10, 10);
    rig.update({ x: 10, z: 10 }, null, STEP, 0);
    // First frame: 9 m further out, looking down more steeply, and always around the player.
    expect(rig.view.distance).toBeCloseTo(24.5, 1);
    expect(rig.view.pitch).toBeGreaterThan(CAMERA.pitch + 0.2);
    const start = lookPoint(rig);
    expect(Math.abs(start.x - 10)).toBeLessThan(0.05);
    expect(Math.abs(start.z - 10)).toBeLessThan(0.05);
    expect(Math.abs(rig.azimuth - (CAMERA.azimuth - Math.PI / 2))).toBeLessThan(0.01);
    settle(rig, { x: 10, z: 10 }, 132, STEP);
    expect(rig.view.pitch).toBeCloseTo(CAMERA.pitch, 6);
    expect(distanceOf(rig)).toBeCloseTo(15.5, 3);
    expect(rig.azimuth).toBeCloseTo(CAMERA.azimuth, 3);
    const end = lookPoint(rig);
    expect(Math.abs(end.x - 10)).toBeLessThan(1e-3);
    expect(Math.abs(end.z - 10)).toBeLessThan(1e-3);
  });

  test('Zone 0 completes two smooth turns in five seconds and Outposts an eighth of a turn', () => {
    const rig = createCameraRig(1);
    const focus = { x: 10, z: 10 };
    rig.startFlyby(10, 10, 'opening');
    let previous = rig.azimuth;
    let swept = 0;
    for (let i = 0; i < 300; i++) {
      rig.update(focus, null, STEP, i * STEP);
      const delta = rig.azimuth - previous;
      expect(Math.abs(delta)).toBeLessThan(0.07);
      swept += delta;
      previous = rig.azimuth;
    }
    expect(swept).toBeCloseTo(Math.PI * 4, 5);
    expect(distanceOf(rig)).toBeCloseTo(CAMERA.distance, 4);
    rig.startFlyby(10, 10, 'hub');
    expect(rig.azimuth).toBeCloseTo(CAMERA.azimuth - Math.PI / 4, 5);
    expect(rig.view.pitch).toBeGreaterThan(CAMERA.pitch + 0.3);
    settle(rig, focus, 85, STEP);
    expect(rig.arrivalProgress).toBeLessThan(1);
    settle(rig, focus, 40, STEP);
    expect(rig.azimuth).toBeCloseTo(CAMERA.azimuth, 5);
    expect(distanceOf(rig)).toBeCloseTo(CAMERA.distance, 4);
  });

  test('a hub arrival interrupting the opening returns to the original heading even on slow frames', () => {
    const rig = createCameraRig(1);
    let ms = 0;
    const clock = () => ms;
    const focus = { x: 4, z: 6 };
    rig.startFlyby(4, 6, 'opening', clock);
    for (let i = 0; i < 5; i++) {
      ms += 200;
      rig.update(focus, null, 0.05, 0);
    }
    expect(rig.azimuth).toBeLessThan(CAMERA.azimuth - Math.PI);
    rig.snap(4, 6);
    rig.startFlyby(4, 6, 'hub', clock);
    for (let i = 0; i < 10; i++) {
      ms += 201;
      rig.update(focus, null, 0.05, 0);
    }
    expect(rig.azimuth).toBeCloseTo(CAMERA.azimuth, 6);
    expect(rig.view.pitch).toBeCloseTo(CAMERA.pitch, 6);
    expect(distanceOf(rig)).toBeCloseTo(CAMERA.distance, 6);
  });

  test('a stall of several seconds after loading does not swallow the turn', () => {
    const rig = createCameraRig(1);
    let ms = 0;
    rig.startFlyby(4, 6, 'zone', () => ms);
    ms = 6000;
    rig.update({ x: 4, z: 6 }, null, 0.05, 0);
    expect(rig.arrivalProgress).toBeLessThan(0.15);
    expect(rig.azimuth).toBeLessThan(CAMERA.azimuth - 1);
  });

  test('A snap cancels a fly-by, so the play view is at once and no sweep plays', () => {
    const rig = createCameraRig(1);
    rig.startFlyby(10, 10);
    rig.snap(10, 10);
    rig.update({ x: 10, z: 10 }, null, STEP, 0);
    expect(distanceOf(rig)).toBeCloseTo(15.5, 6);
    expect(rig.azimuth).toBeCloseTo(CAMERA.azimuth, 9);
  });
});

// ---- Requirement: Rotation about the map ---------------------------------------------------------

describe('Requirement: Rotation about the map', () => {
  test('Key rotation speed: camera-right held for 60 steps changes the azimuth by 1.9 rad plus or minus 0.05', () => {
    const i = make();
    window.dispatchEvent(key('KeyX'));
    expect(i.held('camRight')).toBe(true);
    const rig = createCameraRig(1);
    const start = rig.azimuth;
    for (let n = 0; n < 60; n++) applyCameraInput(i, rig, STEP);
    expect(Math.abs(rig.azimuth - start - 1.9)).toBeLessThanOrEqual(0.05);
  });

  test('opposite rotation keys cancel without suppressing gamepad rotation', () => {
    const input = make();
    window.dispatchEvent(key('KeyX'));
    window.dispatchEvent(key('KeyZ'));
    const rig = createCameraRig(1);
    const start = rig.azimuth;
    applyCameraInput(input, rig, STEP);
    expect(rig.azimuth).toBe(start);
    input.pad.camTurn = -1;
    applyCameraInput(input, rig, STEP);
    expect(rig.azimuth).toBeCloseTo(start - CAMERA.turnRate * STEP, 9);
  });

  test('Wrap: azimuth 6.2 rad plus a rotation of 0.2 rad gives 0.1168 rad (modulo 2 pi)', () => {
    const rig = createCameraRig(1);
    rig.rotate(6.2 - rig.azimuth);
    expect(rig.azimuth).toBeCloseTo(6.2, 9);
    rig.rotate(0.2);
    expect(rig.azimuth).toBeCloseTo(0.1168, 3);
  });

  test('Pitch clamp: a pitch change of 2.0 rad gives 78 degrees, and minus 2.0 rad gives 36 degrees', () => {
    const rig = createCameraRig(1);
    rig.rotate(0, 2.0);
    rig.snap(0, 0);
    expect(distanceOf(rig, 78)).toBeCloseTo(15.5, 6);
    expect(rig.camera.position.y).toBeCloseTo(sinP(78) * 15.5, 4);
    rig.rotate(0, -2.0);
    rig.snap(0, 0);
    expect(rig.camera.position.y).toBeCloseTo(sinP(36) * 15.5, 4);
  });

  test('Move keys follow the screen: at azimuth 90 degrees with W held, forward points to the top of the screen', () => {
    const i = make();
    window.dispatchEvent(key('KeyW'));
    expect(i.held('up')).toBe(true);
    const rig = createCameraRig(1);
    rig.rotate(Math.PI / 2 - rig.azimuth);
    expect(rig.azimuth).toBeCloseTo(Math.PI / 2, 9);
    const b = rig.basis();
    expect(b.fx).toBeCloseTo(-1, 6);
    expect(b.fz).toBeCloseTo(0, 6);
    // The forward ground vector, drawn with the same screen rotation as the minimap, points up.
    const up = toRadar(b.fx, b.fz, rig.azimuth, 1);
    expect(up.x).toBeCloseTo(0, 6);
    expect(up.y).toBeCloseTo(-1, 6);
  });
});

// ---- Requirement: Zoom ---------------------------------------------------------------------------

describe('Requirement: Zoom', () => {
  test('Zoom out three steps: goal 19.7 m and the shown distance reaches it within 0.5 s', () => {
    const rig = createCameraRig(1);
    rig.zoom(3);
    settle(rig, { x: 0, z: 0 }, 30);
    expect(Math.abs(distanceOf(rig) - 19.7)).toBeLessThanOrEqual(0.05);
    settle(rig, { x: 0, z: 0 }, 600, 0.5);
    expect(distanceOf(rig)).toBeCloseTo(19.7, 3);
  });

  test('Clamp far: the wheel turned 20 steps outward stops the distance at 25 m', () => {
    const rig = createCameraRig(1);
    rig.zoom(20);
    settle(rig, { x: 0, z: 0 }, 600);
    expect(distanceOf(rig)).toBeCloseTo(25, 3);
  });

  test('Clamp near: the wheel turned 20 steps inward stops the distance at 9 m', () => {
    const rig = createCameraRig(1);
    rig.zoom(-20);
    settle(rig, { x: 0, z: 0 }, 600);
    expect(distanceOf(rig)).toBeCloseTo(9, 3);
  });

  test('Easing: after the goal changes, 0.1 s later the shown distance has covered about 63 percent of the change', () => {
    // Wheel steps are 1.4 m, so the nearest reachable change of 5 m is 4 steps (5.6 m).
    const rig = createCameraRig(1);
    rig.zoom(4);
    rig.update({ x: 0, z: 0 }, null, 0.05, 0);
    rig.update({ x: 0, z: 0 }, null, 0.05, 0.05);
    const covered = (distanceOf(rig) - 15.5) / 5.6;
    expect(covered).toBeCloseTo(0.632, 2);
  });
});

// ---- Requirement: Follow smoothing and aim lead --------------------------------------------------

describe('Requirement: Follow smoothing and aim lead', () => {
  test('Smoothing time: the player teleports 10 m and after 0.08 s the camera has covered about 63 percent', () => {
    const rig = createCameraRig(1);
    rig.snap(0, 0);
    rig.update({ x: 10, z: 0 }, null, 0.04, 0);
    rig.update({ x: 10, z: 0 }, null, 0.04, 0.04);
    const covered = (rig.camera.position.x - HOME) / 10;
    expect(covered).toBeCloseTo(0.632, 2);
  });

  test('No lead: the pointer ground point 30 m from the player leaves the camera focus on the player', () => {
    const rig = createCameraRig(1);
    rig.snap(10, 10);
    let t = 0;
    for (let i = 0; i < 600; i++) {
      rig.update({ x: 10, z: 10 }, { x: 40, z: 10 }, STEP, t);
      t += STEP;
    }
    expect(Math.abs(rig.camera.position.x - (10 + HOME))).toBeLessThan(1e-3);
    expect(Math.abs(rig.camera.position.z - (10 + HOME))).toBeLessThan(1e-3);
  });

  test('No lead in fixed views: with a named fixed camera active, a far pointer does not move the camera', () => {
    const rig = createCameraRig(1);
    rig.setNamed('hero', { x: 5, z: 5 });
    const before = rig.camera.position.clone();
    settle(rig, { x: 5, z: 5 }, 300);
    let t = 0;
    for (let i = 0; i < 300; i++) {
      rig.update({ x: 5, z: 5 }, { x: 40, z: 5 }, STEP, t);
      t += STEP;
    }
    expect(rig.camera.position.distanceTo(before)).toBeLessThan(1e-6);
  });

  test('Smoothing against the brief: the tuning value is 0.08 s, below the 0.1 s floor of GAME.md', () => {
    expect(CAMERA.smoothTime).toBe(0.08);
    expect(CAMERA.smoothTime).toBeLessThan(0.1);
  });
});

// ---- Requirement: Screen shake -------------------------------------------------------------------

describe('Requirement: Screen shake', () => {
  test('Offset size: shake 0.5 gives a camera offset of at most 0.095 m', () => {
    const rig = createCameraRig(1);
    rig.snap(0, 0);
    rig.addShake(0.5);
    let peak = 0;
    for (let i = 0; i < 1000; i++) {
      rig.update({ x: 0, z: 0 }, null, 0, i * 0.001);
      const dx = Math.abs(rig.camera.position.x - HOME);
      const dz = Math.abs(rig.camera.position.z - HOME);
      expect(Math.max(dx, dz)).toBeLessThanOrEqual(0.095 + 1e-9);
      peak = Math.max(peak, dx, dz);
    }
    // The offset is really applied: the peak is close to the 0.095 m limit.
    expect(peak).toBeGreaterThan(0.09);
  });

  test('Shake decays: shake set to 1 and 0.5 s pass gives a shake of 0', () => {
    const rig = createCameraRig(1);
    rig.snap(0, 0);
    rig.addShake(1);
    settle(rig, { x: 0, z: 0 }, 30);
    // Shake is not exposed by the rig; a zero shake shows as a zero offset.
    expect(Math.abs(rig.camera.position.x - HOME)).toBeLessThan(1e-6);
    expect(Math.abs(rig.camera.position.z - HOME)).toBeLessThan(1e-6);
  });

  test('Added shake caps: shake of 0.7 added twice gives 1.0, so the offset peaks at 0.38 m', () => {
    const rig = createCameraRig(1);
    rig.snap(0, 0);
    rig.addShake(0.7);
    rig.addShake(0.7);
    let peak = 0;
    for (let i = 0; i < 1000; i++) {
      rig.update({ x: 0, z: 0 }, null, 0, i * 0.001);
      const dx = Math.abs(rig.camera.position.x - HOME);
      const dz = Math.abs(rig.camera.position.z - HOME);
      expect(Math.max(dx, dz)).toBeLessThanOrEqual(0.38 + 1e-9);
      peak = Math.max(peak, dx, dz);
    }
    expect(peak).toBeGreaterThan(0.37);
  });

  test('Shake is presentation only: the same action list with shake events applied to the camera gives equal simulation summaries', () => {
    // Two identical sims: one is watched by a camera that takes every shake event, the other by none.
    const setup = (sim: ReturnType<typeof makeSim>) => {
      equipWeapon(sim, 'halberd');
      invulnerable(sim);
      for (const a of [-0.5, 0, 0.5]) spawn(sim, 'enforcer', 12 + Math.sin(a) * 2, 12 + Math.cos(a) * 2);
      return sim;
    };
    const plain = setup(makeSim({ seed: 7, scene: 'reference' }));
    const shaken = setup(makeSim({ seed: 7, scene: 'reference' }));
    const rig = createCameraRig(1);
    let shakeEvents = 0;
    let t = 0;
    for (let n = 0; n < 240; n++) {
      const a = actions({ attack: true, aimX: 12, aimZ: 20 });
      step(plain, a);
      step(shaken, a);
      for (const ev of shaken.events) {
        if (ev.type === 'explosion') rig.addShake(0.45);
        else if (ev.type === 'hit') rig.addShake(0.08);
        else if (ev.type === 'death') rig.addShake(0.14);
        else continue;
        shakeEvents++;
      }
      rig.update({ x: 12, z: 12 }, null, STEP, t);
      t += STEP;
    }
    expect(shakeEvents).toBeGreaterThan(0);
    expect(summarize(shaken)).toEqual(summarize(plain));
  });
});

// ---- Requirement: Named fixed cameras ------------------------------------------------------------

describe('Requirement: Named fixed cameras', () => {
  test('Hero view: at (5, 5) the camera distance is 15 m, pitch 56 degrees and azimuth 45 degrees', () => {
    const rig = createCameraRig(1);
    rig.setNamed('hero', { x: 5, z: 5 });
    expect(rig.azimuth).toBeCloseTo(Math.PI / 4, 9);
    expect(rig.camera.position.y).toBeCloseTo(sinP(56) * 15, 4);
    const horizontal = Math.hypot(rig.camera.position.x - 5, rig.camera.position.z - 5);
    expect(horizontal).toBeCloseTo(Math.cos(DEG(56)) * 15, 4);
  });

  test('Fixed ignores zoom: with the top view active, turning the wheel leaves the distance at 24 m', () => {
    const rig = createCameraRig(1);
    rig.setNamed('top', { x: 0, z: 0 });
    rig.zoom(5);
    settle(rig, { x: 0, z: 0 }, 300);
    expect(distanceOf(rig, 89)).toBeCloseTo(24, 4);
  });

  test('Play restores: after the low view, selecting play gives azimuth 45, pitch 50 and distance 15.5 m', () => {
    const rig = createCameraRig(1);
    rig.setNamed('low', { x: 0, z: 0 });
    rig.setNamed('play', { x: 0, z: 0 });
    expect(rig.azimuth).toBeCloseTo(Math.PI / 4, 9);
    expect(rig.camera.position.y).toBeCloseTo(sinP(50) * 15.5, 4);
    expect(Math.hypot(rig.camera.position.x, rig.camera.position.z)).toBeCloseTo(Math.cos(DEG(50)) * 15.5, 4);
  });
});

// ---- Requirement: Default input bindings ---------------------------------------------------------

describe('Requirement: Default input bindings', () => {
  test('Letters and arrows are equal: holding ArrowLeft holds the left action', () => {
    const i = make();
    window.dispatchEvent(key('ArrowLeft'));
    expect(i.held('left')).toBe(true);
  });

  test('Pressed lasts one frame: Space goes down and the frame ends, so dodge is pressed for that frame and not the next', () => {
    const i = make();
    window.dispatchEvent(key('Space'));
    expect(i.pressed('dodge')).toBe(true);
    i.endFrame();
    expect(i.pressed('dodge')).toBe(false);
    expect(i.held('dodge')).toBe(true);
  });

  test('W is pressed for the first frame and held until keyup', () => {
    const input = make();
    window.dispatchEvent(key('KeyW'));
    expect(input.held('up')).toBe(true);
    expect(input.pressed('up')).toBe(true);
    input.endFrame();
    expect(input.held('up')).toBe(true);
    expect(input.pressed('up')).toBe(false);
    window.dispatchEvent(evt('keyup', { code: 'KeyW' }));
    expect(input.held('up')).toBe(false);
  });

  test('Right hand alongside movement', () => {
    const input = make();
    window.dispatchEvent(key('KeyW'));
    window.dispatchEvent(key('KeyU'));
    expect([input.held('up'), input.leftHeld, input.leftPressed]).toEqual([true, true, true]);
    input.endFrame();
    expect([input.leftHeld, input.leftPressed]).toEqual([true, false]);
    window.dispatchEvent(evt('keyup', { code: 'KeyU' }));
    window.dispatchEvent(key('KeyJ'));
    expect([input.held('up'), input.leftHeld, input.held('attack')]).toEqual([true, false, true]);
  });

  test('Custom U binding', () => {
    const input = make();
    input.setBindings({ dodge: ['KeyU'] });
    window.dispatchEvent(key('KeyU'));
    expect([input.held('dodge'), input.leftHeld, input.leftPressed]).toEqual([true, false, false]);
  });

  test('live remap moves attack from J to K without recreating input', () => {
    const input = make();
    input.setBindings({ attack: ['KeyK'] });
    window.dispatchEvent(key('KeyK'));
    expect(input.pressed('attack')).toBe(true);
    input.endFrame();
    window.dispatchEvent(evt('keyup', { code: 'KeyK' }));
    window.dispatchEvent(key('KeyJ'));
    expect(input.pressed('attack')).toBe(false);
    expect(input.held('attack')).toBe(false);
  });

  test('Auto-repeat is ignored: repeated keydown events for a held key do not press again', () => {
    const i = make();
    window.dispatchEvent(key('KeyW'));
    i.endFrame();
    window.dispatchEvent(key('KeyW', { repeat: true }));
    window.dispatchEvent(key('KeyW', { repeat: true }));
    expect(i.pressed('up')).toBe(false);
    expect(i.held('up')).toBe(true);
  });

  test('Remapping: a bindings table mapping dodge to KeyV only means Space no longer dodges and V does', () => {
    const i = make({ ...DEFAULT_BINDINGS, dodge: ['KeyV'] });
    window.dispatchEvent(key('Space'));
    expect(i.pressed('dodge')).toBe(false);
    window.dispatchEvent(key('KeyV'));
    expect(i.pressed('dodge')).toBe(true);
  });

  test('Mouse buttons are codes: the attack action is held until the left button goes up, even when the pointer leaves the canvas', () => {
    const i = make();
    target.dispatchEvent(evt('pointerdown', { button: 0, clientX: 100, clientY: 50 }));
    expect(i.held('attack')).toBe(true);
    target.dispatchEvent(evt('pointerleave', { button: 0 }));
    expect(i.held('attack')).toBe(true);
    window.dispatchEvent(evt('pointerup', { button: 0 }));
    expect(i.held('attack')).toBe(false);
  });
});

// ---- Requirement: Input hygiene ------------------------------------------------------------------

describe('Requirement: Input hygiene', () => {
  // Scenario: Typing in a field
  test('Typing does not move: W typed in a text field does not hold the up action', () => {
    const i = make();
    window.dispatchEvent(key('KeyW', { target: { tagName: 'INPUT' } }));
    expect(i.held('up')).toBe(false);
  });

  test('Blur releases: D held, then the window loses focus, releases the right action', () => {
    const i = make();
    window.dispatchEvent(key('KeyD'));
    expect(i.held('right')).toBe(true);
    window.dispatchEvent(evt('blur'));
    expect(i.held('right')).toBe(false);
  });

  test('blur releases both mouse buttons, Shift and movement together', () => {
    const i = make();
    window.dispatchEvent(key('KeyD'));
    window.dispatchEvent(key('ShiftLeft'));
    for (const button of [0, 2])
      target.dispatchEvent(evt('pointerdown', { button, clientX: 100, clientY: 50 }));
    const held = () => [i.held('right'), i.held('standGround'), i.leftHeld, i.rightHeld];
    expect(held()).toEqual([true, true, true, true]);
    window.dispatchEvent(evt('blur'));
    expect(held()).toEqual([false, false, false, false]);
  });
  test('No scroll on Space: with the canvas focused, Space has its default page action prevented', () => {
    make();
    vi.stubGlobal('document', { activeElement: target, body });
    const e = key('Space', {}, true);
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });

  test('Right click is not a menu: the right button on the canvas opens no context menu and counts as held', () => {
    const i = make();
    target.dispatchEvent(evt('pointerdown', { button: 2, clientX: 0, clientY: 0 }));
    expect(i.rightHeld).toBe(true);
    const menu = evt('contextmenu', {}, true);
    target.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
  });
});

// ---- Requirement: Pointer aim on the ground ------------------------------------------------------

describe('Requirement: Pointer aim on the ground', () => {
  test('Centre of the screen: the aim point lies within 1.5 m of the look-at ray meeting the ground, 0.9 / tan(50) m toward the view', () => {
    const rig = createCameraRig(1);
    rig.snap(10, 10);
    const out = { x: 0, z: 0 };
    expect(rig.groundPoint(0, 0, out)).toBe(true);
    // The view leans toward (-x, -z) at azimuth 45; the ground hit is 0.9 / tan(50) m beyond the focus.
    const shift = (0.9 / Math.tan(DEG(50))) * Math.SQRT1_2;
    expect(Math.hypot(out.x - (10 - shift), out.z - (10 - shift))).toBeLessThan(1.5);
  });

  test('Sky keeps the old aim: with the pointer above the horizon in the low view, the aim point is the previous one', () => {
    const rig = createCameraRig(1);
    rig.setNamed('low', { x: 0, z: 0 });
    const out = { x: 3, z: 4 };
    expect(rig.groundPoint(0, 1, out)).toBe(false);
    expect(out).toEqual({ x: 3, z: 4 });
  });

  test('Minimap rotation: when the azimuth changes by 90 degrees the minimap rotates by the same angle, and screen up stays up', () => {
    const rig = createCameraRig(1);
    const dx = 3;
    const dz = -2;
    const r0 = rimAngle(dx, dz, rig.azimuth);
    rig.rotate(Math.PI / 2);
    const r1 = rimAngle(dx, dz, rig.azimuth);
    expect(wrapAngle(r1 - r0)).toBeCloseTo(Math.PI / 2, 9);
    const b = rig.basis();
    const up = toRadar(b.fx, b.fz, rig.azimuth, 1);
    expect(up.x).toBeCloseTo(0, 6);
    expect(up.y).toBeCloseTo(-1, 6);
  });

  test('Outside the canvas: when the pointer leaves the canvas it is flagged outside', () => {
    const i = make();
    target.dispatchEvent(evt('pointerdown', { button: 0, clientX: 50, clientY: 50 }));
    window.dispatchEvent(evt('pointerup', { button: 0 }));
    expect(i.pointer.inside).toBe(true);
    target.dispatchEvent(evt('pointerleave', { clientX: 300, clientY: 300 }));
    expect(i.pointer.inside).toBe(false);
  });
});
