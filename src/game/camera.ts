import * as THREE from 'three/webgpu';

/**
 * Top-down camera that circles the map. It follows an interpolated focus point with smoothing,
 * can be rotated about the vertical axis and zoomed, and adds shake as an offset after smoothing.
 * Tuning lives in CAMERA; nothing here touches game state.
 */
export const CAMERA = {
  fov: 46,
  /** Angle above the horizon, radians. */
  pitch: THREE.MathUtils.degToRad(56),
  pitchMin: THREE.MathUtils.degToRad(38),
  pitchMax: THREE.MathUtils.degToRad(80),
  azimuth: Math.PI / 4,
  distance: 21,
  distanceMin: 11,
  distanceMax: 30,
  /** Follow smoothing time in seconds (GAME.md: 0.1 to 0.2). */
  smoothTime: 0.14,
  /** Rotation speed for the rotate keys, radians per second. */
  turnRate: 1.9,
  zoomStep: 1.6,
  /** How far the view leans toward the aim point, 0..1 of the aim offset. */
  aimLead: 0.12,
  shakeDecay: 7,
  shakeMetres: 0.45,
} as const;

export type CameraName = 'hero' | 'top' | 'low' | 'play';

/**
 * A pose that replaces the follow camera for a scripted shot (the Collapse). World units and
 * degrees. `up` is the camera's up vector; give one that is not parallel to the view direction.
 */
export interface CameraPose {
  x: number;
  y: number;
  z: number;
  /** Point looked at. */
  tx: number;
  ty: number;
  tz: number;
  fov: number;
  far: number;
  up: readonly [number, number, number];
}

export interface CameraRig {
  camera: THREE.PerspectiveCamera;
  readonly azimuth: number;
  resize(aspect: number): void;
  rotate(deltaAzimuth: number, deltaPitch?: number): void;
  zoom(steps: number): void;
  addShake(amount: number): void;
  /** Snaps to the focus without smoothing (teleport, level change). */
  snap(x: number, z: number): void;
  /** Follows the focus. `time` is deterministic time in seconds, used for shake noise. */
  update(
    focus: { x: number; z: number },
    aim: { x: number; z: number } | null,
    dt: number,
    time: number,
  ): void;
  /**
   * Scripted shot: while a pose is set, `update` places the camera there and nothing else moves
   * it (no follow, shake, rotate or zoom). `null` hands control back to the follow camera.
   */
  setOverride(pose: CameraPose | null): void;
  /** Point the follow camera looks at (for scripted shots that start from the current view). */
  target(): { x: number; y: number; z: number };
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
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, aspect, 0.5, 220);
  let azimuth: number = CAMERA.azimuth;
  let pitch: number = CAMERA.pitch;
  let distance: number = CAMERA.distance;
  let goalDistance: number = CAMERA.distance;
  let shake = 0;
  let fixed = false;
  let override: CameraPose | null = null;
  const baseFar = camera.far;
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
    camera.lookAt(center.x + shakeX, 0.9, center.z + shakeZ);
    camera.updateMatrixWorld();
  };
  place(0, 0);

  return {
    camera,
    get azimuth() {
      return azimuth;
    },
    resize(next) {
      camera.aspect = next;
      camera.updateProjectionMatrix();
    },
    rotate(da, dp = 0) {
      if (fixed || override) return;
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
      center.set(x, 0, z);
      place(0, 0);
    },
    setOverride(pose) {
      if (!pose && override) {
        camera.up.set(0, 1, 0);
        camera.fov = CAMERA.fov;
        camera.far = baseFar;
        camera.updateProjectionMatrix();
        override = null;
        place(0, 0);
        return;
      }
      override = pose;
    },
    target() {
      return { x: center.x, y: 0.9, z: center.z };
    },
    update(focus, aim, dt, time) {
      if (override) {
        const o = override;
        camera.position.set(o.x, o.y, o.z);
        camera.up.set(o.up[0], o.up[1], o.up[2]);
        camera.lookAt(o.tx, o.ty, o.tz);
        if (camera.fov !== o.fov || camera.far !== o.far) {
          camera.fov = o.fov;
          camera.far = o.far;
          camera.updateProjectionMatrix();
        }
        camera.updateMatrixWorld();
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
      distance += (goalDistance - distance) * (1 - Math.exp(-dt / 0.1));
      shake = Math.max(0, shake - CAMERA.shakeDecay * dt * shake - dt * 0.4);
      const s = shake * shake * CAMERA.shakeMetres;
      place(Math.sin(time * 61.3) * s, Math.cos(time * 47.9) * s);
    },
    setNamed(name, focus) {
      if (name === 'play') {
        fixed = false;
        azimuth = CAMERA.azimuth;
        pitch = CAMERA.pitch;
        distance = goalDistance = CAMERA.distance;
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
