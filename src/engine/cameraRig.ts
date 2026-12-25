/**
 * Camera rig adapter (`camera-controls@3.1.2`) for Three.js WebGPU.
 *
 * Wraps `CameraControls` behind a bounded, top-down adapter with `[0.08, 0.2] s`
 * damping/smoothing, polar/azimuth/zoom limits, named view transitions, and a
 * deterministic `?test=1` bypass that forces instant snaps (`enableTransition = false`).
 *
 * This is the ONLY module in the codebase permitted to import `camera-controls`.
 */
import CameraControls from 'camera-controls';
import * as THREE from 'three/webgpu';
import { markUsed } from './libraryRegistry';

export const CAMERA_RIG_DEFAULTS = {
  smoothTime: 0.14,
  smoothTimeMin: 0.08,
  smoothTimeMax: 0.2,
  minDistance: 8,
  maxDistance: 28,
  minPolarAngle: 0.42,
  maxPolarAngle: 1.18,
  minAzimuthAngle: -Infinity,
  maxAzimuthAngle: Infinity,
} as const;

export type Vec3Input =
  { readonly x: number; readonly y: number; readonly z: number } | readonly [number, number, number];

export interface CameraRigOptions {
  /** Damping/smoothing time in seconds, clamped to [0.08, 0.2] (default 0.14). */
  smoothTime?: number;
  /** Minimum dolly distance in metres (default 8). */
  minDistance?: number;
  /** Maximum dolly distance in metres (default 28). */
  maxDistance?: number;
  /** Minimum polar angle from +Y zenith in radians (default 0.42). */
  minPolarAngle?: number;
  /** Maximum polar angle from +Y zenith in radians (default 1.18). */
  maxPolarAngle?: number;
  /** Minimum azimuth angle in radians (default -Infinity). */
  minAzimuthAngle?: number;
  /** Maximum azimuth angle in radians (default Infinity). */
  maxAzimuthAngle?: number;
  /** Forces enableTransition = false on all transitions for deterministic ?test=1 runs. */
  testMode?: boolean;
}

export interface CameraRig {
  readonly controls: CameraControls;
  readonly testMode: boolean;
  setTarget(x: number, y: number, z: number, smooth?: boolean): Promise<void>;
  orbitBy(azimuthDelta: number, polarDelta: number, smooth?: boolean): Promise<void>;
  orbitTo(azimuthAngle: number, polarAngle: number, smooth?: boolean): Promise<void>;
  zoomTo(distance: number, smooth?: boolean): Promise<void>;
  setNamedView(pos: Vec3Input, target: Vec3Input, smooth?: boolean): Promise<void>;
  /** Records per-frame camera-controls ownership without running `setLookAt` or `controls.update`. */
  markFrame(): void;
  update(dt: number): boolean;
  dispose(): void;
}

let installed = false;

function ensureInstalled(): void {
  if (installed) return;
  if (typeof globalThis.DOMRect === 'undefined') {
    // Headless Node tests instantiate CameraControls without a browser DOM.
    (globalThis as Record<string, unknown>).DOMRect = class DOMRectPolyfill {
      x: number;
      y: number;
      width: number;
      height: number;
      constructor(x = 0, y = 0, width = 0, height = 0) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
      }
      get top(): number {
        return this.y;
      }
      get left(): number {
        return this.x;
      }
      get right(): number {
        return this.x + this.width;
      }
      get bottom(): number {
        return this.y + this.height;
      }
    };
  }
  CameraControls.install({
    THREE: {
      Vector2: THREE.Vector2,
      Vector3: THREE.Vector3,
      Vector4: THREE.Vector4,
      Quaternion: THREE.Quaternion,
      Matrix4: THREE.Matrix4,
      Spherical: THREE.Spherical,
      Box3: THREE.Box3,
      Sphere: THREE.Sphere,
      Raycaster: THREE.Raycaster,
    },
  });
  installed = true;
}

/** Detects `?test=1` safely across browser and headless Node environments. */
function detectTestMode(explicit?: boolean): boolean {
  if (explicit !== undefined) return explicit;
  const winSearch = (globalThis as { window?: { location?: { search?: string } } }).window?.location?.search;
  const locSearch = (globalThis as { location?: { search?: string } }).location?.search;
  const search = typeof winSearch === 'string' && winSearch.length > 0 ? winSearch : locSearch;
  if (typeof search !== 'string' || search.length === 0) return false;
  return new URLSearchParams(search).get('test') === '1';
}

function toXYZ(v: Vec3Input): { x: number; y: number; z: number } {
  if (Array.isArray(v)) {
    return { x: v[0], y: v[1], z: v[2] };
  }
  const obj = v as { readonly x: number; readonly y: number; readonly z: number };
  return { x: obj.x, y: obj.y, z: obj.z };
}

/**
 * Creates a bounded top-down camera rig backed by `camera-controls`.
 *
 * All transition methods accept a `smooth` flag (default `true`), which is
 * forced to `false` when `testMode` is active so `?test=1` snapshots snap
 * instantaneously without wall-clock damping.
 */
export function createCameraRig(
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  domElement?: HTMLElement,
  opts?: CameraRigOptions,
): CameraRig {
  ensureInstalled();
  markUsed('camera-controls');

  const testMode = detectTestMode(opts?.testMode);
  const rawSmooth = opts?.smoothTime ?? CAMERA_RIG_DEFAULTS.smoothTime;
  const smoothTime = THREE.MathUtils.clamp(
    Number.isFinite(rawSmooth) ? rawSmooth : CAMERA_RIG_DEFAULTS.smoothTime,
    CAMERA_RIG_DEFAULTS.smoothTimeMin,
    CAMERA_RIG_DEFAULTS.smoothTimeMax,
  );

  const minDistance = Math.max(0.01, opts?.minDistance ?? CAMERA_RIG_DEFAULTS.minDistance);
  const maxDistance = Math.max(minDistance, opts?.maxDistance ?? CAMERA_RIG_DEFAULTS.maxDistance);
  const minPolarAngle = THREE.MathUtils.clamp(
    opts?.minPolarAngle ?? CAMERA_RIG_DEFAULTS.minPolarAngle,
    0,
    Math.PI,
  );
  const maxPolarAngle = THREE.MathUtils.clamp(
    Math.max(minPolarAngle, opts?.maxPolarAngle ?? CAMERA_RIG_DEFAULTS.maxPolarAngle),
    minPolarAngle,
    Math.PI,
  );
  const minAzimuthAngle = opts?.minAzimuthAngle ?? CAMERA_RIG_DEFAULTS.minAzimuthAngle;
  const maxAzimuthAngle = Math.max(
    minAzimuthAngle,
    opts?.maxAzimuthAngle ?? CAMERA_RIG_DEFAULTS.maxAzimuthAngle,
  );

  const controls = new CameraControls(camera, domElement);
  controls.smoothTime = smoothTime;
  controls.draggingSmoothTime = smoothTime;
  controls.minDistance = minDistance;
  controls.maxDistance = maxDistance;
  controls.minPolarAngle = minPolarAngle;
  controls.maxPolarAngle = maxPolarAngle;
  controls.minAzimuthAngle = minAzimuthAngle;
  controls.maxAzimuthAngle = maxAzimuthAngle;
  controls.enabled = !testMode;

  let disposed = false;

  const resolveTransition = (smooth = true): boolean => (testMode ? false : smooth);

  const applyImmediateIfSnap = (enableTransition: boolean, promise: Promise<void>): Promise<void> => {
    if (!enableTransition) {
      controls.update(0);
    }
    return promise;
  };

  return {
    controls,
    testMode,

    setTarget(x: number, y: number, z: number, smooth = true): Promise<void> {
      if (disposed) return Promise.resolve();
      const enableTransition = resolveTransition(smooth);
      return applyImmediateIfSnap(enableTransition, controls.moveTo(x, y, z, enableTransition));
    },

    orbitBy(azimuthDelta: number, polarDelta: number, smooth = true): Promise<void> {
      if (disposed) return Promise.resolve();
      const enableTransition = resolveTransition(smooth);
      return applyImmediateIfSnap(
        enableTransition,
        controls.rotate(azimuthDelta, polarDelta, enableTransition),
      );
    },

    orbitTo(azimuthAngle: number, polarAngle: number, smooth = true): Promise<void> {
      if (disposed) return Promise.resolve();
      const enableTransition = resolveTransition(smooth);
      return applyImmediateIfSnap(
        enableTransition,
        controls.rotateTo(azimuthAngle, polarAngle, enableTransition),
      );
    },

    zoomTo(distance: number, smooth = true): Promise<void> {
      if (disposed) return Promise.resolve();
      const enableTransition = resolveTransition(smooth);
      return applyImmediateIfSnap(enableTransition, controls.dollyTo(distance, enableTransition));
    },

    setNamedView(pos: Vec3Input, target: Vec3Input, smooth = true): Promise<void> {
      if (disposed) return Promise.resolve();
      const enableTransition = resolveTransition(smooth);
      const p = toXYZ(pos);
      const t = toXYZ(target);
      return applyImmediateIfSnap(
        enableTransition,
        controls.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, enableTransition),
      );
    },

    markFrame(): void {
      if (disposed) return;
      markUsed('camera-controls');
    },

    update(dt: number): boolean {
      if (disposed) return false;
      markUsed('camera-controls');
      const safeDt = testMode ? 0 : Number.isFinite(dt) && dt > 0 ? dt : 0;
      return controls.update(safeDt);
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      controls.dispose();
    },
  };
}
