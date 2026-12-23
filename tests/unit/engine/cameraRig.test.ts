import * as THREE from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CAMERA_RIG_DEFAULTS, type CameraRig, createCameraRig } from '../../../src/engine/cameraRig';
import { resetUsage, usageCount } from '../../../src/shared/usage';

const activeRigs: CameraRig[] = [];

function makeCamera(): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 220);
  cam.position.set(10, 12, 10);
  cam.lookAt(0, 0, 0);
  return cam;
}

function makeRig(
  opts?: Parameters<typeof createCameraRig>[2],
  domElement?: HTMLElement,
  camera = makeCamera(),
): { rig: CameraRig; camera: THREE.PerspectiveCamera } {
  const rig = createCameraRig(camera, domElement, opts);
  activeRigs.push(rig);
  return { rig, camera };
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
      width: 800,
      height: 600,
      right: 800,
      bottom: 600,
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

describe('cameraRig adapter (camera-controls)', () => {
  test('marks camera-controls usage on creation and every update', () => {
    const { rig } = makeRig({ testMode: false });
    expect(usageCount('camera-controls')).toBe(1);

    rig.update(1 / 60);
    rig.update(1 / 60);
    expect(usageCount('camera-controls')).toBe(3);
  });

  test('applies default smoothTime (0.14 s) clamped to [0.08, 0.2] and default top-down bounds', () => {
    const { rig } = makeRig({ testMode: false });
    expect(rig.controls.smoothTime).toBe(CAMERA_RIG_DEFAULTS.smoothTime);
    expect(rig.controls.draggingSmoothTime).toBe(CAMERA_RIG_DEFAULTS.smoothTime);
    expect(rig.controls.minDistance).toBe(8);
    expect(rig.controls.maxDistance).toBe(28);
    expect(rig.controls.minPolarAngle).toBe(0.42);
    expect(rig.controls.maxPolarAngle).toBe(1.18);
    expect(rig.controls.minAzimuthAngle).toBe(-Infinity);
    expect(rig.controls.maxAzimuthAngle).toBe(Infinity);

    const low = makeRig({ smoothTime: 0.01, testMode: false }).rig;
    expect(low.controls.smoothTime).toBe(0.08);

    const high = makeRig({ smoothTime: 0.75, testMode: false }).rig;
    expect(high.controls.smoothTime).toBe(0.2);

    const mid = makeRig({ smoothTime: 0.12, testMode: false }).rig;
    expect(mid.controls.smoothTime).toBe(0.12);

    const nonFinite = makeRig({ smoothTime: Number.NaN, testMode: false }).rig;
    expect(nonFinite.controls.smoothTime).toBe(0.14);
  });

  test('clamps zoomTo distance to [minDistance, maxDistance] and orbitBy polar angle to [minPolarAngle, maxPolarAngle]', () => {
    const { rig } = makeRig({ testMode: false });

    void rig.zoomTo(2, false);
    expect(rig.controls.distance).toBeCloseTo(8, 5);

    void rig.zoomTo(90, false);
    expect(rig.controls.distance).toBeCloseTo(28, 5);

    void rig.zoomTo(16, false);
    expect(rig.controls.distance).toBeCloseTo(16, 5);

    void rig.orbitBy(0, -10, false);
    expect(rig.controls.polarAngle).toBeCloseTo(0.42, 5);

    void rig.orbitBy(0, 10, false);
    expect(rig.controls.polarAngle).toBeCloseTo(1.18, 5);
  });

  test('respects custom azimuth bounds on orbitBy', () => {
    const { rig } = makeRig({
      testMode: false,
      minAzimuthAngle: -0.5,
      maxAzimuthAngle: 0.5,
    });

    void rig.orbitBy(5, 0, false);
    expect(rig.controls.azimuthAngle).toBeCloseTo(0.5, 5);

    void rig.orbitBy(-5, 0, false);
    expect(rig.controls.azimuthAngle).toBeCloseTo(-0.5, 5);
  });

  test('setTarget translates target while preserving orbit distance & angles, and damps when smooth=true', () => {
    const { rig, camera } = makeRig({ smoothTime: 0.14, testMode: false });
    void rig.setNamedView({ x: 0, y: 12, z: 12 }, { x: 0, y: 0, z: 0 }, false);
    const startDist = rig.controls.distance;

    // Smooth transition: does not snap immediately before update()
    void rig.setTarget(10, 0, 10, true);
    const currentTarget = new THREE.Vector3();
    rig.controls.getTarget(currentTarget, false);
    expect(currentTarget.x).toBeCloseTo(0, 5);

    // Damps toward target over ~0.14s and settles after ~1.5s
    for (let i = 0; i < 90; i++) {
      rig.update(1 / 60);
    }
    rig.controls.getTarget(currentTarget, false);
    expect(currentTarget.x).toBeCloseTo(10, 2);
    expect(currentTarget.y).toBeCloseTo(0, 2);
    expect(currentTarget.z).toBeCloseTo(10, 2);
    expect(rig.controls.distance).toBeCloseTo(startDist, 2);
    expect(camera.position.x).toBeCloseTo(10, 2);
    expect(camera.position.z).toBeCloseTo(22, 2);
  });

  test('setNamedView supports Vec3 objects and tuples and snaps when smooth=false', () => {
    const { rig, camera } = makeRig({ testMode: false });

    void rig.setNamedView({ x: 5, y: 18, z: -7 }, { x: 1, y: 0.9, z: 2 }, false);
    expect(camera.position.x).toBeCloseTo(5, 5);
    expect(camera.position.y).toBeCloseTo(18, 5);
    expect(camera.position.z).toBeCloseTo(-7, 5);

    const target = new THREE.Vector3();
    rig.controls.getTarget(target, false);
    expect(target.x).toBeCloseTo(1, 5);
    expect(target.y).toBeCloseTo(0.9, 5);
    expect(target.z).toBeCloseTo(2, 5);

    void rig.setNamedView([0, 24, 0.5], [0, 0.9, 0], false);
    expect(camera.position.x).toBeCloseTo(0, 5);
    expect(camera.position.y).toBeCloseTo(24, 5);
    expect(camera.position.z).toBeCloseTo(0.5, 5);
  });

  test('opts.testMode === true forces enableTransition = false and snaps all methods immediately', () => {
    const { rig, camera } = makeRig({ testMode: true });
    expect(rig.testMode).toBe(true);

    const moveSpy = vi.spyOn(rig.controls, 'moveTo');
    const rotateSpy = vi.spyOn(rig.controls, 'rotate');
    const dollySpy = vi.spyOn(rig.controls, 'dollyTo');
    const lookSpy = vi.spyOn(rig.controls, 'setLookAt');

    // Even when smooth=true is explicitly passed, testMode forces enableTransition = false
    void rig.setNamedView({ x: 0, y: 10, z: 10 }, { x: 0, y: 0, z: 0 }, true);
    expect(lookSpy).toHaveBeenCalledWith(0, 10, 10, 0, 0, 0, false);
    expect(camera.position.y).toBeCloseTo(10, 5);

    void rig.setTarget(4, 0.9, -3, true);
    expect(moveSpy).toHaveBeenCalledWith(4, 0.9, -3, false);
    const target = new THREE.Vector3();
    rig.controls.getTarget(target, false);
    expect(target.x).toBeCloseTo(4, 5);
    expect(target.y).toBeCloseTo(0.9, 5);
    expect(target.z).toBeCloseTo(-3, 5);

    const prevAzimuth = rig.controls.azimuthAngle;
    void rig.orbitBy(0.4, 0.1, true);
    expect(rotateSpy).toHaveBeenCalledWith(0.4, 0.1, false);
    expect(rig.controls.azimuthAngle).toBeCloseTo(prevAzimuth + 0.4, 5);

    void rig.zoomTo(20, true);
    expect(dollySpy).toHaveBeenCalledWith(20, false);
    expect(rig.controls.distance).toBeCloseTo(20, 5);
  });

  test('auto-detects ?test=1 from window.location.search when opts.testMode is omitted', () => {
    vi.stubGlobal('window', { location: { search: '?scene=hub&test=1' } });
    const { rig, camera } = makeRig();
    expect(rig.testMode).toBe(true);

    void rig.setNamedView({ x: 3, y: 15, z: 6 }, { x: 0, y: 0.9, z: 0 }, true);
    expect(camera.position.x).toBeCloseTo(3, 5);
    expect(camera.position.y).toBeCloseTo(15, 5);
    expect(camera.position.z).toBeCloseTo(6, 5);
  });

  test('update sanitizes non-finite or negative dt and dispose cleans up controls and listeners', () => {
    const mockDom = makeMockDomElement();
    const { rig } = makeRig({ testMode: false }, mockDom.el);

    expect(mockDom.attrs.get('data-camera-controls-version')).toBeDefined();
    expect(mockDom.listeners.size).toBeGreaterThan(0);

    const disposeSpy = vi.spyOn(rig.controls, 'dispose');
    expect(() => rig.update(-1)).not.toThrow();
    expect(() => rig.update(Number.NaN)).not.toThrow();

    rig.dispose();
    rig.dispose(); // idempotent
    expect(disposeSpy).toHaveBeenCalledTimes(1);
    expect(mockDom.attrs.has('data-camera-controls-version')).toBe(false);
    expect(rig.update(1 / 60)).toBe(false);
  });
});
