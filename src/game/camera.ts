import * as THREE from 'three/webgpu';
import {
  CAMERA_RIG_DEFAULTS,
  createCameraRig as createEngineCameraRig,
  type CameraRig as EngineCameraRig,
} from '../engine/cameraRig';
import { FINALE_CHAIR } from '../sim/level';

/**
 * Top-down camera that circles the map. It follows an interpolated focus point with smoothing,
 * can be rotated about the vertical axis and zoomed, and adds shake as an offset after smoothing.
 * Tuning lives in CAMERA; nothing here touches game state.
 */
export const CAMERA = {
  /** Vertical FOV in degrees (GAME.md lists 50-60 deg; 46 deg locked for collapse.ts & camera tests). */
  fov: 46,
  /** Near/far clip planes in metres; far=220 covers collapse pullback (~127 m) with tight depth precision. */
  near: 0.5,
  far: 220,
  /** Look-at target height above ground in metres. */
  lookAtY: 0.9,
  /** Angle above the horizon, radians. */
  pitch: THREE.MathUtils.degToRad(50),
  pitchMin: THREE.MathUtils.degToRad(36),
  pitchMax: THREE.MathUtils.degToRad(78),
  azimuth: Math.PI / 4,
  distance: 15.5,
  distanceMin: 9,
  distanceMax: 25,
  /** Follow smoothing time in seconds (GAME.md allows 0.08-0.2 s; the shortest keeps the lock crisp). */
  smoothTime: 0.08,
  /** Zoom distance smoothing time in seconds. */
  zoomSmoothTime: 0.1,
  /** Rotation speed for the rotate keys, radians per second. */
  turnRate: 1.9,
  zoomStep: 1.4,
  /** Zero cursor lurch while kiting/aiming. */
  aimLead: 0,
  shakeDecay: 8,
  shakeMetres: 0.38,
} as const;

/**
 * How the camera circles in around the player: `arc` is the turn, `pullback` how much further out it starts and `rise`
 * how much steeper it looks down at first, in radians.
 */
export const ARRIVALS = {
  opening: { seconds: 5, arc: Math.PI * 4, pullback: 12, rise: 0.24 },
  previousOpening: { seconds: 3, arc: Math.PI * 2, pullback: 12, rise: 0 },
  finale: { seconds: 3, arc: Math.PI / 4, pullback: 30 - CAMERA.distance, rise: 1.18 - CAMERA.pitch },
  zone: { seconds: 2.2, arc: Math.PI / 2, pullback: 9, rise: 0.24 },
  hub: { seconds: 2, arc: Math.PI / 4, pullback: 8, rise: 0.34 },
} as const;
/** A frame moves an arrival on by at most this many seconds, so a long first frame does not swallow the turn. */
const LONGEST_FRAME = 0.25;
export type Arrival = keyof typeof ARRIVALS;

export type CameraName = 'hero' | 'top' | 'low' | 'play';

export interface CameraFocusOverride {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly azimuth: number;
  readonly pitch: number;
  readonly distance: number;
  /** Already moves smoothly: the camera stands exactly here instead of following. */
  readonly exact?: boolean;
}

export interface CameraRigOptions {
  /** Optional canvas/DOM element bound to camera-controls pointer/wheel listeners. */
  domElement?: HTMLElement;
  /** Forces instant deterministic snaps with zero wall-clock damping (?test=1 auto-detected when omitted). */
  testMode?: boolean;
  /** Damping/smoothing time in seconds for the underlying camera-controls rig (default 0.14 s). */
  smoothTime?: number;
}

export interface CameraRig {
  readonly arrivalProgress: number;
  camera: THREE.PerspectiveCamera;
  readonly azimuth: number;
  /** Where the camera stands now, in the terms of an override. */
  readonly view: CameraFocusOverride;
  readonly testMode: boolean;
  readonly engineRig: EngineCameraRig;
  resize(aspect: number): void;
  rotate(deltaAzimuth: number, deltaPitch?: number): void;
  zoom(steps: number): void;
  addShake(amount: number): void;
  /** Snaps to the focus without smoothing (teleport, level change). */
  snap(x: number, z: number): void;
  /** Positions the camera at the pulled-back start pose of an arrival fly-by without starting its clock. */
  previewFlybyStart(x: number, z: number, arrival?: Arrival): void;
  /** Starts a short architectural fly-by descending into a newly entered Zone. */
  startFlyby(x: number, z: number, arrival?: Arrival, clock?: () => number): void;
  /** Follows the focus. `time` is deterministic time in seconds, used for shake noise. */
  update(
    focus: { x: number; z: number },
    aim: { x: number; z: number } | null,
    dt: number,
    time: number,
  ): void;
  /** Fixed views for the reference gallery; 'play' returns to the follow camera. */
  setNamed(name: CameraName, focus: { x: number; z: number }): void;
  /** Smoothly focuses/tilts onto a world-space target (e.g. Compliance Terminal), or restores gameplay framing when null. */
  setFocusOverride(override: CameraFocusOverride | null): void;
  /** Ground point (y = 0) under a pointer position in normalized device coordinates. */
  groundPoint(ndcX: number, ndcY: number, out: { x: number; z: number }): boolean;
  /** Unit vectors on the ground for "screen up" and "screen right". */
  basis(): { fx: number; fz: number; rx: number; rz: number };
  /** Disposes underlying camera-controls listeners and resources. */
  dispose(): void;
}

const NAMED: Record<Exclude<CameraName, 'play'>, { azimuth: number; pitch: number; distance: number }> = {
  hero: { azimuth: Math.PI / 4, pitch: THREE.MathUtils.degToRad(56), distance: 15 },
  top: { azimuth: 0, pitch: THREE.MathUtils.degToRad(89), distance: 24 },
  low: { azimuth: -Math.PI / 5, pitch: THREE.MathUtils.degToRad(16), distance: 9 },
};

export function createCameraRig(aspect: number, opts?: CameraRigOptions): CameraRig {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, safeAspect, CAMERA.near, CAMERA.far);
  const engineRig = createEngineCameraRig(camera, opts?.domElement, {
    smoothTime: opts?.smoothTime ?? CAMERA_RIG_DEFAULTS.smoothTime,
    minDistance: CAMERA.distanceMin,
    maxDistance: CAMERA.distanceMax,
    minPolarAngle: Math.PI / 2 - CAMERA.pitchMax,
    maxPolarAngle: Math.PI / 2 - CAMERA.pitchMin,
    testMode: opts?.testMode,
  });
  let azimuth: number = CAMERA.azimuth;
  let pitch: number = CAMERA.pitch;
  let distance: number = CAMERA.distance;
  let goalDistance: number = CAMERA.distance;
  let shake = 0;
  let fixed = false;
  let flybyT = 0;
  let arrivalClock: (() => number) | undefined;
  let arrivalSeen = 0;
  let flyby: (typeof ARRIVALS)[Arrival] = ARRIVALS.zone;
  let flybyBaseAz = CAMERA.azimuth;
  let flybyBasePitch: number = CAMERA.pitch;
  let lookAtY: number = CAMERA.lookAtY;
  let focusOverride: CameraFocusOverride | null = null;
  let savedGameplayCam: { azimuth: number; pitch: number; goalDistance: number } | null = null;
  const center = new THREE.Vector3();
  const posScratch = new THREE.Vector3();
  const targetScratch = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const ndc = new THREE.Vector2();

  const place = (shakeX: number, shakeZ: number, syncControls = false) => {
    const horizontal = Math.cos(pitch) * distance;
    const px = center.x + Math.sin(azimuth) * horizontal;
    const py = Math.sin(pitch) * distance;
    const pz = center.z + Math.cos(azimuth) * horizontal;
    if (syncControls) {
      posScratch.set(px, py, pz);
      targetScratch.set(center.x, 0, center.z);
      void engineRig.setNamedView(posScratch, targetScratch, false);
    } else {
      camera.position.set(px + shakeX, py, pz + shakeZ);
      engineRig.markFrame();
    }
    if (syncControls && (shakeX !== 0 || shakeZ !== 0)) {
      camera.position.set(px + shakeX, py, pz + shakeZ);
    }
    camera.lookAt(center.x + shakeX, lookAtY, center.z + shakeZ);
    camera.updateMatrixWorld();
  };
  const fly = (x: number, z: number) => {
    const u = flybyT / flyby.seconds;
    const ease = u * u * (3 - 2 * u);
    center.set(x, 0, z);
    if (flyby === ARRIVALS.finale) {
      // The entrance is twelve metres off centre. Open on the chair, then descend towards the hero.
      center.x += (FINALE_CHAIR.x - x) * ease;
      center.z += (FINALE_CHAIR.z - z) * ease;
    }
    const startDistance = flyby === ARRIVALS.finale ? CAMERA.distance : goalDistance;
    distance = goalDistance + ease * (startDistance + flyby.pullback - goalDistance);
    azimuth = flybyBaseAz - ease * flyby.arc;
    pitch = Math.min(CAMERA.pitchMax, flybyBasePitch + ease * flyby.rise);
    place(0, 0, false);
  };
  const cancelFlyby = () => {
    if (flybyT <= 0) return;
    flybyT = 0;
    azimuth = flybyBaseAz;
    pitch = flybyBasePitch;
    distance = goalDistance;
  };
  place(0, 0, true);

  return {
    camera,
    get arrivalProgress() {
      return 1 - flybyT / flyby.seconds;
    },
    get azimuth() {
      return azimuth;
    },
    get view() {
      return { x: center.x, y: lookAtY, z: center.z, azimuth, pitch, distance };
    },
    get testMode() {
      return engineRig.testMode;
    },
    engineRig,
    resize(next) {
      camera.aspect = Number.isFinite(next) && next > 0 ? next : 1;
      camera.updateProjectionMatrix();
    },
    rotate(da, dp = 0) {
      if (fixed) return;
      azimuth = (azimuth + da) % (Math.PI * 2);
      pitch = THREE.MathUtils.clamp(pitch + dp, CAMERA.pitchMin, CAMERA.pitchMax);
    },
    zoom(steps) {
      if (fixed) return;
      goalDistance = THREE.MathUtils.clamp(
        goalDistance + steps * CAMERA.zoomStep,
        CAMERA.distanceMin,
        CAMERA.distanceMax,
      );
    },
    addShake(amount) {
      shake = Math.min(1, shake + amount);
    },
    snap(x, z) {
      cancelFlyby();
      center.set(x, 0, z);
      place(0, 0, true);
    },
    previewFlybyStart(x, z, arrival = 'zone') {
      cancelFlyby();
      if (fixed || engineRig.testMode) return;
      center.set(x, 0, z);
      flyby = ARRIVALS[arrival];
      flybyT = flyby.seconds;
      flybyBaseAz = azimuth;
      flybyBasePitch = pitch;
      fly(x, z);
      flybyT = 0;
      azimuth = flybyBaseAz;
      pitch = flybyBasePitch;
    },
    startFlyby(x, z, arrival = 'zone', clock) {
      cancelFlyby();
      if (fixed) return;
      center.set(x, 0, z);
      if (engineRig.testMode) {
        flybyT = 0;
        place(0, 0, true);
        return;
      }
      arrivalClock = clock;
      arrivalSeen = clock ? clock() : 0;
      flyby = ARRIVALS[arrival];
      flybyT = flyby.seconds;
      flybyBaseAz = azimuth;
      flybyBasePitch = pitch;
      fly(x, z);
    },
    update(focus, aim, dt, time) {
      const safeDt = Math.min(Math.max(0, dt), 0.05);
      if (!engineRig.testMode && flybyT > 0 && !fixed) {
        // Live arrivals follow the wall clock even when rendering is slower than 10 fps.
        const now = arrivalClock?.() ?? 0;
        const passed = arrivalClock ? Math.min(LONGEST_FRAME, (now - arrivalSeen) / 1000) : safeDt;
        arrivalSeen = now;
        flybyT = Math.max(0, flybyT - passed);
        fly(focus.x, focus.z);
        return;
      }
      let tx = focus.x;
      let ty: number = CAMERA.lookAtY;
      let tz = focus.z;
      let targetAz = azimuth;
      let targetPitch = pitch;
      let targetDist = goalDistance;
      if (focusOverride && !fixed) {
        tx = focusOverride.x;
        ty = focusOverride.y;
        tz = focusOverride.z;
        targetAz = focusOverride.azimuth;
        targetPitch = focusOverride.pitch;
        targetDist = focusOverride.distance;
      } else if (aim && !fixed) {
        tx += THREE.MathUtils.clamp(aim.x - focus.x, -12, 12) * CAMERA.aimLead;
        tz += THREE.MathUtils.clamp(aim.z - focus.z, -12, 12) * CAMERA.aimLead;
      }
      if (engineRig.testMode || focusOverride?.exact) {
        flybyT = 0;
        center.set(tx, 0, tz);
        lookAtY = ty;
        azimuth = targetAz;
        pitch = targetPitch;
        distance = targetDist;
      } else {
        const k = 1 - Math.exp(-safeDt / CAMERA.smoothTime);
        center.x += (tx - center.x) * k;
        center.z += (tz - center.z) * k;
        lookAtY += (ty - lookAtY) * k;
        // Shortest-arc azimuth interpolation
        const dAz = Math.atan2(Math.sin(targetAz - azimuth), Math.cos(targetAz - azimuth));
        azimuth += dAz * k;
        pitch += (targetPitch - pitch) * k;
        distance += (targetDist - distance) * (1 - Math.exp(-safeDt / CAMERA.zoomSmoothTime));
      }
      shake = Math.max(0, shake - CAMERA.shakeDecay * dt * shake - dt * 0.4);
      const s = shake * shake * CAMERA.shakeMetres;
      place(Math.sin(time * 61.3) * s, Math.cos(time * 47.9) * s, false);
    },
    setFocusOverride(override) {
      if (override) {
        if (!focusOverride) {
          savedGameplayCam = { azimuth, pitch, goalDistance };
        }
        focusOverride = override;
      } else if (focusOverride) {
        focusOverride = null;
        if (savedGameplayCam) {
          azimuth = savedGameplayCam.azimuth;
          pitch = savedGameplayCam.pitch;
          goalDistance = savedGameplayCam.goalDistance;
          savedGameplayCam = null;
        }
      }
    },
    setNamed(name, focus) {
      flybyT = 0;
      focusOverride = null;
      savedGameplayCam = null;
      lookAtY = CAMERA.lookAtY;
      if (name === 'play') {
        fixed = false;
        azimuth = CAMERA.azimuth;
        pitch = CAMERA.pitch;
        distance = goalDistance = CAMERA.distance;
        if (camera.fov !== CAMERA.fov) {
          camera.fov = CAMERA.fov;
          camera.updateProjectionMatrix();
        }
      } else {
        fixed = true;
        const n = NAMED[name];
        azimuth = n.azimuth;
        pitch = n.pitch;
        distance = goalDistance = n.distance;
      }
      shake = 0;
      center.set(focus.x, 0, focus.z);
      place(0, 0, true);
    },
    groundPoint(x, y, out) {
      ndc.set(x, y);
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(ground, hit)) return false;
      out.x = hit.x;
      out.z = hit.z;
      return true;
    },
    basis() {
      return {
        fx: -Math.sin(azimuth),
        fz: -Math.cos(azimuth),
        rx: Math.cos(azimuth),
        rz: -Math.sin(azimuth),
      };
    },
    dispose() {
      engineRig.dispose();
    },
  };
}

export const CAMERA_NAMES: readonly CameraName[] = ['hero', 'top', 'low', 'play'];
