import * as THREE from 'three/webgpu';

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
  /** Follow smoothing time in seconds (GAME.md lists 0.1-0.2 s; 0.08 s kept for crisp lock & tests). */
  smoothTime: 0.08,
  /** Zoom distance smoothing time in seconds. */
  zoomSmoothTime: 0.1,
  /** Duration of zone-entry fly-by in seconds. */
  flybyDuration: 2.0,
  /** Rotation speed for the rotate keys, radians per second. */
  turnRate: 1.9,
  zoomStep: 1.4,
  /** Zero cursor lurch while kiting/aiming. */
  aimLead: 0,
  shakeDecay: 8,
  shakeMetres: 0.38,
} as const;

export type CameraName = 'hero' | 'top' | 'low' | 'play';

export interface CameraRig {
  camera: THREE.PerspectiveCamera;
  readonly azimuth: number;
  resize(aspect: number): void;
  rotate(deltaAzimuth: number, deltaPitch?: number): void;
  zoom(steps: number): void;
  addShake(amount: number): void;
  /** Snaps to the focus without smoothing (teleport, level change). */
  snap(x: number, z: number): void;
  /** Starts a short architectural fly-by descending into a newly entered Zone. */
  startFlyby(x: number, z: number): void;
  /** Follows the focus. `time` is deterministic time in seconds, used for shake noise. */
  update(
    focus: { x: number; z: number },
    aim: { x: number; z: number } | null,
    dt: number,
    time: number,
  ): void;
  /** Fixed views for the reference gallery; 'play' returns to the follow camera. */
  setNamed(name: CameraName, focus: { x: number; z: number }): void;
  /** Ground point (y = 0) under a pointer position in normalized device coordinates. */
  groundPoint(ndcX: number, ndcY: number, out: { x: number; z: number }): boolean;
  /** Unit vectors on the ground for "screen up" and "screen right". */
  basis(): { fx: number; fz: number; rx: number; rz: number };
}

const NAMED: Record<Exclude<CameraName, 'play'>, { azimuth: number; pitch: number; distance: number }> = {
  hero: { azimuth: Math.PI / 4, pitch: THREE.MathUtils.degToRad(56), distance: 15 },
  top: { azimuth: 0, pitch: THREE.MathUtils.degToRad(89), distance: 24 },
  low: { azimuth: -Math.PI / 5, pitch: THREE.MathUtils.degToRad(16), distance: 9 },
};

export function createCameraRig(aspect: number): CameraRig {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, safeAspect, CAMERA.near, CAMERA.far);
  let azimuth: number = CAMERA.azimuth;
  let pitch: number = CAMERA.pitch;
  let distance: number = CAMERA.distance;
  let goalDistance: number = CAMERA.distance;
  let shake = 0;
  let fixed = false;
  let flybyT = 0;
  let flybyBaseAz = CAMERA.azimuth;
  const center = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const ndc = new THREE.Vector2();

  const place = (shakeX: number, shakeZ: number) => {
    const horizontal = Math.cos(pitch) * distance;
    camera.position.set(
      center.x + Math.sin(azimuth) * horizontal + shakeX,
      Math.sin(pitch) * distance,
      center.z + Math.cos(azimuth) * horizontal + shakeZ,
    );
    camera.lookAt(center.x + shakeX, CAMERA.lookAtY, center.z + shakeZ);
    camera.updateMatrixWorld();
  };
  place(0, 0);

  return {
    camera,
    get azimuth() {
      return azimuth;
    },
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
      flybyT = 0;
      center.set(x, 0, z);
      place(0, 0);
    },
    startFlyby(x, z) {
      if (fixed) return;
      center.set(x, 0, z);
      flybyT = CAMERA.flybyDuration;
      flybyBaseAz = azimuth;
      place(0, 0);
    },
    update(focus, aim, dt, time) {
      const safeDt = Math.min(Math.max(0, dt), 0.05);
      if (flybyT > 0 && !fixed) {
        flybyT = Math.max(0, flybyT - safeDt);
        // Organic logarithmic deceleration curve (fast swoop that glides naturally to rest).
        const u = flybyT / CAMERA.flybyDuration;
        const ease = Math.log1p(u * 4.5) / Math.log1p(4.5);
        center.set(focus.x + ease * 4.5, 0, focus.z - ease * 3.5);
        distance = goalDistance + ease * 15.5;
        azimuth = flybyBaseAz - ease * 0.52;
        place(0, 0);
        return;
      }
      let tx = focus.x;
      let tz = focus.z;
      if (aim && !fixed) {
        tx += THREE.MathUtils.clamp(aim.x - focus.x, -12, 12) * CAMERA.aimLead;
        tz += THREE.MathUtils.clamp(aim.z - focus.z, -12, 12) * CAMERA.aimLead;
      }
      const k = 1 - Math.exp(-dt / CAMERA.smoothTime);
      center.x += (tx - center.x) * k;
      center.z += (tz - center.z) * k;
      distance += (goalDistance - distance) * (1 - Math.exp(-dt / CAMERA.zoomSmoothTime));
      shake = Math.max(0, shake - CAMERA.shakeDecay * dt * shake - dt * 0.4);
      const s = shake * shake * CAMERA.shakeMetres;
      place(Math.sin(time * 61.3) * s, Math.cos(time * 47.9) * s);
    },
    setNamed(name, focus) {
      flybyT = 0;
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
      place(0, 0);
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
  };
}

export const CAMERA_NAMES: readonly CameraName[] = ['hero', 'top', 'low', 'play'];
