import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CAMERA_RIG_DEFAULTS } from '../../../src/engine/cameraRig';
import { CAMERA, type CameraRig, createCameraRig } from '../../../src/game/camera';
import { resetUsage, usageCount } from '../../../src/shared/usage';

const activeRigs: CameraRig[] = [];

function makeRig(aspect = 16 / 9, opts?: Parameters<typeof createCameraRig>[1]): CameraRig {
  const rig = createCameraRig(aspect, opts);
  activeRigs.push(rig);
  return rig;
}

function makeMockDomElement(): {
  el: HTMLElement;
  attrs: Map<string, string>;
  listeners: Map<string, Set<EventListenerOrEventListenerObject>>;
} {
  const attrs = new Map<string, string>();
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  const docListeners = new Map<string, Set<EventListenerOrEventListenerObject>>();

  const ownerDocument = {
    pointerLockElement: null,
    addEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type)?.add(fn);
    },
    removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
      docListeners.get(type)?.delete(fn);
    },
    exitPointerLock: vi.fn(),
  };

  const el = {
    style: { touchAction: '', userSelect: '', webkitUserSelect: '' },
    ownerDocument,
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    removeAttribute: (k: string) => attrs.delete(k),
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      width: 1280,
      height: 720,
      right: 1280,
      bottom: 720,
      x: 0,
      y: 0,
    }),
    addEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(fn);
    },
    removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
      listeners.get(type)?.delete(fn);
    },
    requestPointerLock: vi.fn(),
  } as unknown as HTMLElement;

  return { el, attrs, listeners };
}

beforeEach(() => {
  resetUsage();
});

afterEach(() => {
  while (activeRigs.length > 0) {
    activeRigs.pop()?.dispose();
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('live top-down camera -> cameraRig (camera-controls) integration', () => {
  test('wires camera-controls adapter with smoothTime 0.14 s and bounded zoom/orbit in live play', () => {
    const mockDom = makeMockDomElement();
    const rig = makeRig(16 / 9, { domElement: mockDom.el, testMode: false });

    expect(rig.testMode).toBe(false);
    expect(rig.engineRig.testMode).toBe(false);
    expect(rig.engineRig.controls.enabled).toBe(true);
    expect(rig.engineRig.controls.smoothTime).toBe(CAMERA_RIG_DEFAULTS.smoothTime);
    expect(rig.engineRig.controls.smoothTime).toBe(0.14);
    expect(rig.engineRig.controls.draggingSmoothTime).toBe(0.14);

    // Bounded zoom and orbit limits mirror CAMERA play bounds.
    expect(rig.engineRig.controls.minDistance).toBe(CAMERA.distanceMin);
    expect(rig.engineRig.controls.maxDistance).toBe(CAMERA.distanceMax);
    expect(rig.engineRig.controls.minPolarAngle).toBeCloseTo(Math.PI / 2 - CAMERA.pitchMax, 6);
    expect(rig.engineRig.controls.maxPolarAngle).toBeCloseTo(Math.PI / 2 - CAMERA.pitchMin, 6);

    // Marks usage on creation and on every update frame.
    const initialUsage = usageCount('camera-controls');
    expect(initialUsage).toBeGreaterThanOrEqual(1);
    rig.update({ x: 0, z: 0 }, null, 1 / 60, 1 / 60);
    expect(usageCount('camera-controls')).toBe(initialUsage + 1);
    expect(mockDom.attrs.get('data-camera-controls-version')).toBeDefined();

    // Dispose cleans up DOM listeners idempotently.
    rig.dispose();
    rig.dispose();
    expect(mockDom.attrs.has('data-camera-controls-version')).toBe(false);
  });

  test('live play applies camera-controls 0.14 s damping and bounded zoom/orbit transitions', () => {
    const rig = makeRig(16 / 9, { testMode: false });
    rig.snap(0, 0);

    // Damped zoom transition does not snap immediately before stepping update().
    void rig.engineRig.zoomTo(22, true);
    expect(rig.engineRig.controls.distance).toBeCloseTo(CAMERA.distance, 4);

    for (let i = 0; i < 90; i++) {
      rig.engineRig.update(1 / 60);
    }
    expect(rig.engineRig.controls.distance).toBeCloseTo(22, 2);

    // Bounds clamp zoom [9, 25] and polar orbit [pi/2 - 78deg, pi/2 - 36deg].
    void rig.engineRig.zoomTo(100, false);
    expect(rig.engineRig.controls.distance).toBeCloseTo(CAMERA.distanceMax, 5);
    void rig.engineRig.zoomTo(1, false);
    expect(rig.engineRig.controls.distance).toBeCloseTo(CAMERA.distanceMin, 5);

    void rig.engineRig.orbitTo(Math.PI / 4, 0.01, false);
    expect(rig.engineRig.controls.polarAngle).toBeCloseTo(Math.PI / 2 - CAMERA.pitchMax, 5);
    void rig.engineRig.orbitTo(Math.PI / 4, 1.5, false);
    expect(rig.engineRig.controls.polarAngle).toBeCloseTo(Math.PI / 2 - CAMERA.pitchMin, 5);
  });

  test('snap and setNamed synchronize underlying camera-controls target and spherical state while preserving lookAtY', () => {
    const rig = makeRig(16 / 9, { testMode: false });
    rig.snap(10, 10);

    const target = new THREE.Vector3();
    rig.engineRig.controls.getTarget(target, false);
    expect(target.x).toBeCloseTo(10, 5);
    expect(target.y).toBeCloseTo(0, 5);
    expect(target.z).toBeCloseTo(10, 5);
    expect(rig.engineRig.controls.distance).toBeCloseTo(CAMERA.distance, 5);
    expect(rig.engineRig.controls.azimuthAngle).toBeCloseTo(CAMERA.azimuth, 5);
    expect(rig.engineRig.controls.polarAngle).toBeCloseTo(Math.PI / 2 - CAMERA.pitch, 5);

    const toLookAt = new THREE.Vector3(10, CAMERA.lookAtY, 10).sub(rig.camera.position).normalize();
    expect(rig.camera.getWorldDirection(new THREE.Vector3()).dot(toLookAt)).toBeCloseTo(1, 6);

    rig.setNamed('hero', { x: 5, z: -3 });
    rig.engineRig.controls.getTarget(target, false);
    expect(target.x).toBeCloseTo(5, 5);
    expect(target.z).toBeCloseTo(-3, 5);
    expect(rig.engineRig.controls.distance).toBeCloseTo(15, 5);
  });

  test('auto-detects ?test=1 from window.location.search and snaps deterministically with zero wall-clock drift', () => {
    vi.stubGlobal('window', { location: { search: '?test=1&seed=7&scene=hub' } });

    const mockDom = makeMockDomElement();
    // Notice 1-arg or options without explicit testMode auto-detects ?test=1 (matching game.ts boot).
    const rig = makeRig(16 / 9, { domElement: mockDom.el });

    expect(rig.testMode).toBe(true);
    expect(rig.engineRig.testMode).toBe(true);
    expect(rig.engineRig.controls.enabled).toBe(false);

    // startFlyby bypasses 2.0 s sweep in ?test=1 and snaps directly to focus at play distance.
    rig.startFlyby(12, -8);
    expect(rig.camera.position.y).toBeCloseTo(Math.sin(CAMERA.pitch) * CAMERA.distance, 5);
    expect(rig.azimuth).toBeCloseTo(CAMERA.azimuth, 6);

    // update() snaps focus & zoom instantaneously with zero exponential/damping lag.
    rig.zoom(3);
    rig.update({ x: 30, z: -20 }, null, 1 / 60, 0);
    const expectedDist = CAMERA.distance + 3 * CAMERA.zoomStep;
    const horiz = Math.cos(CAMERA.pitch) * expectedDist;
    expect(rig.camera.position.x).toBeCloseTo(30 + Math.sin(CAMERA.azimuth) * horiz, 5);
    expect(rig.camera.position.y).toBeCloseTo(Math.sin(CAMERA.pitch) * expectedDist, 5);
    expect(rig.camera.position.z).toBeCloseTo(-20 + Math.cos(CAMERA.azimuth) * horiz, 5);

    // Repeated updates with arbitrary dt produce zero wall-clock drift.
    const frozenPos = rig.camera.position.clone();
    rig.update({ x: 30, z: -20 }, null, 0.5, 0);
    expect(rig.camera.position.distanceTo(frozenPos)).toBe(0);
  });

  test('explicit testMode: true forces instant snaps on engineRig even when smooth=true is requested', () => {
    const rig = makeRig(1, { testMode: true, smoothTime: 0.14 });
    expect(rig.testMode).toBe(true);

    void rig.engineRig.setTarget(8, 0, -4, true);
    const target = new THREE.Vector3();
    rig.engineRig.controls.getTarget(target, false);
    expect(target.x).toBeCloseTo(8, 5);
    expect(target.z).toBeCloseTo(-4, 5);

    void rig.engineRig.zoomTo(20, true);
    expect(rig.engineRig.controls.distance).toBeCloseTo(20, 5);

    const before = rig.camera.position.clone();
    rig.engineRig.update(0.25);
    expect(rig.camera.position.distanceTo(before)).toBe(0);
  });
});

describe('camera shake', () => {
  const focus = { x: 0, z: 0 };
  /** The rig at rest on the focus, and the offset of its camera from there after an update. */
  function resting() {
    const rig = makeRig();
    rig.snap(0, 0);
    const base = rig.camera.position.clone();
    const offset = (dt: number, time: number) => {
      rig.update(focus, null, dt, time);
      return rig.camera.position.clone().sub(base);
    };
    return { rig, offset };
  }

  test('Full shake: at shake 1 the camera moves at most 0.38 m along each ground axis', () => {
    const { rig, offset } = resting();
    rig.addShake(5);
    // With no time passed, shake stays at 1; these two moments are the peaks of the two waves.
    expect(offset(0, Math.PI / 2 / 61.3).x).toBeCloseTo(0.38, 6);
    expect(offset(0, 0).z).toBeCloseTo(0.38, 6);
    for (let i = 0; i < 400; i++) {
      const o = offset(0, i / 97);
      expect(Math.abs(o.x)).toBeLessThanOrEqual(0.38 + 1e-9);
      expect(Math.abs(o.z)).toBeLessThanOrEqual(0.38 + 1e-9);
    }
  });

  test('Fade out: without a new shake the camera is at rest after about 0.4 s', () => {
    const { rig, offset } = resting();
    rig.addShake(1);
    const sizes: number[] = [];
    for (let frame = 1; frame <= 30; frame++) sizes.push(offset(1 / 60, 0).length());
    expect(sizes[5]).toBeGreaterThan(0.01);
    expect(sizes[18]).toBeGreaterThan(0);
    for (const size of sizes.slice(23)) expect(size).toBeCloseTo(0, 9);
  });
});
