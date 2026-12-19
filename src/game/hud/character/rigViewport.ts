/**
 * Interactive Orbital 3D K-04 Rig Viewport Controller for the Character Sheet.
 *
 * Owns:
 * 1. Pure zero-allocation orbital camera state (`createRigOrbitState`) supporting pointer/touch
 *    drag, keyboard (`Arrow*` / `Q` / `E`), and gamepad right-stick input with `reducedMotion`.
 * 2. Dedicated lightweight preview `THREE.Scene` + `THREE.PerspectiveCamera` + K-04 couture
 *    silhouette mesh + 5-weapon mount (`weaponMounts.ts`) + live read-only ailment/calibration glow
 *    (`playerGlow.ts`), with strict pause-on-close (`setActive(false)` = zero frame ticks).
 *
 * Imports strictly from `three/webgpu` (never bare `three` or legacy renderers), supports
 * `?forceWebGL=1` parity in browsers, and runs safely headless in Node unit tests.
 */
import * as THREE from 'three/webgpu';
import type { TierName } from '../../../engine/quality';
import { isReducedMotion } from '../../../engine/reducedMotion';
import { MAX_CALIBRATION, TIER_COLORS } from '../../../sim/items/tuning';
import type { Item, ItemSlot, WeaponClass } from '../../../sim/items/types';
import type { AilmentId, AilmentsSnapshot } from '../../../sim/systems/ailments';
import type { PlayerAnim } from '../../../sim/traits';
import {
  computePlayerGlowState,
  createPlayerGlowRig,
  PLAYER_GLOW_COLORS,
  type PlayerGlowRig,
  type PlayerGlowState,
} from '../../view/actors/playerGlow';
import {
  createWeaponMountRig,
  readEquippedWeaponClass,
  type WeaponMountRig,
} from '../../view/actors/weaponMounts';
import type { CharacterInfo } from './characterMath';

export const DEFAULT_ORBIT_YAW = 0.36;
export const DEFAULT_ORBIT_PITCH = 0.12;
export const MIN_ORBIT_PITCH = -0.45;
export const MAX_ORBIT_PITCH = 0.6;
export const DEFAULT_ORBIT_DISTANCE = 2.65;
export const ORBIT_CAMERA_TARGET_Y = 0.96;

/** Bloom threshold is 0.94 in look.ts; keep preview emissive accent safely below blowout. */
export const RIG_PREVIEW_MAX_EMISSIVE = 0.92;

export const K04_COUTURE_PALETTE = {
  ceramicHelmet: 0xf5f5f7,
  bubbleVisor: 0x040507,
  charcoalCarapace: 0x1c1c1e,
  crimsonPauldron: 0xff2442,
  coatLining: 0x7d0c1f,
  brushedTitanium: 0x8c8c94,
  baselineCyan: PLAYER_GLOW_COLORS.baselineCyan,
} as const;

const ARMOR_PREVIEW_SLOTS = ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
type ArmorPreviewSlot = (typeof ARMOR_PREVIEW_SLOTS)[number];

const ORIGIN_POS = { x: 0, y: 0, z: 0 } as const;

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : Math.min(v, max);
}

function finiteOr(v: number | undefined, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

export interface RigOrbitOptions {
  initialYaw?: number;
  initialPitch?: number;
  minPitch?: number;
  maxPitch?: number;
  distance?: number;
  reducedMotion?: boolean;
  dragSensitivity?: number;
  keySpeed?: number;
  gamepadSpeed?: number;
  gamepadDeadzone?: number;
  damping?: number;
}

export interface KeyOrbitInputObj {
  left?: boolean;
  right?: boolean;
  up?: boolean;
  down?: boolean;
  q?: boolean;
  e?: boolean;
  ArrowLeft?: boolean;
  ArrowRight?: boolean;
  ArrowUp?: boolean;
  ArrowDown?: boolean;
  KeyQ?: boolean;
  KeyE?: boolean;
  yawDir?: number;
  pitchDir?: number;
}

export type KeyOrbitInput = KeyOrbitInputObj | ReadonlySet<string>;

export interface RigOrbitState {
  readonly yaw: number;
  readonly pitch: number;
  readonly targetYaw: number;
  readonly targetPitch: number;
  readonly distance: number;
  readonly reducedMotion: boolean;
  readonly isSettled: boolean;
  setReducedMotion(enabled: boolean): void;
  dragDelta(dx: number, dy: number, reducedMotionOverride?: boolean): void;
  stepKeyOrbit(input: KeyOrbitInput, dt: number, reducedMotionOverride?: boolean): void;
  stepGamepadOrbit(stickX: number, stickY: number, dt: number, reducedMotionOverride?: boolean): void;
  resetOrbit(reducedMotionOverride?: boolean): void;
  stepDampedOrbit(dt: number, reducedMotionOverride?: boolean): void;
  applyToCamera(camera: THREE.PerspectiveCamera, targetX?: number, targetY?: number, targetZ?: number): void;
}

/**
 * Pure orbital yaw/pitch camera state controller for K-04.
 * Zero per-call allocations; supports pointer drag, Arrow/Q/E keyboard, gamepad right-stick,
 * exponential damping, and instant `reducedMotion` snapping.
 */
export function createRigOrbitState(options: RigOrbitOptions = {}): RigOrbitState {
  const minPitch = finiteOr(options.minPitch, MIN_ORBIT_PITCH);
  const maxPitch = Math.max(minPitch, finiteOr(options.maxPitch, MAX_ORBIT_PITCH));
  const initYaw = finiteOr(options.initialYaw, DEFAULT_ORBIT_YAW);
  const initPitch = clamp(finiteOr(options.initialPitch, DEFAULT_ORBIT_PITCH), minPitch, maxPitch);
  const distance = Math.max(0.8, finiteOr(options.distance, DEFAULT_ORBIT_DISTANCE));
  const dragSensitivity = finiteOr(options.dragSensitivity, 0.0085);
  const keySpeed = finiteOr(options.keySpeed, 2.2);
  const gamepadSpeed = finiteOr(options.gamepadSpeed, 2.6);
  const gamepadDeadzone = clamp(finiteOr(options.gamepadDeadzone, 0.16), 0, 0.9);
  const damping = Math.max(0.1, finiteOr(options.damping, 14));

  let yaw = initYaw;
  let pitch = initPitch;
  let targetYaw = initYaw;
  let targetPitch = initPitch;
  let reducedMotion = Boolean(options.reducedMotion);

  const snapIfReduced = (override?: boolean): void => {
    if (override ?? reducedMotion) {
      yaw = targetYaw;
      pitch = targetPitch;
    }
  };

  return {
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    get targetYaw() {
      return targetYaw;
    },
    get targetPitch() {
      return targetPitch;
    },
    get distance() {
      return distance;
    },
    get reducedMotion() {
      return reducedMotion;
    },
    get isSettled() {
      return Math.abs(targetYaw - yaw) < 1e-4 && Math.abs(targetPitch - pitch) < 1e-4;
    },
    setReducedMotion(enabled) {
      reducedMotion = Boolean(enabled);
      if (reducedMotion) {
        yaw = targetYaw;
        pitch = targetPitch;
      }
    },
    dragDelta(dx, dy, reducedMotionOverride) {
      const sdx = Number.isFinite(dx) ? dx : 0;
      const sdy = Number.isFinite(dy) ? dy : 0;
      if (sdx === 0 && sdy === 0) return;
      targetYaw += sdx * dragSensitivity;
      targetPitch = clamp(targetPitch + sdy * dragSensitivity, minPitch, maxPitch);
      snapIfReduced(reducedMotionOverride);
    },
    stepKeyOrbit(input, dt, reducedMotionOverride) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      let yawDir = 0;
      let pitchDir = 0;

      if (input instanceof Set) {
        const negYaw = input.has('ArrowLeft') || input.has('KeyQ') || input.has('q') || input.has('Q');
        const posYaw = input.has('ArrowRight') || input.has('KeyE') || input.has('e') || input.has('E');
        const negPitch = input.has('ArrowUp');
        const posPitch = input.has('ArrowDown');
        yawDir = (posYaw ? 1 : 0) - (negYaw ? 1 : 0);
        pitchDir = (posPitch ? 1 : 0) - (negPitch ? 1 : 0);
      } else {
        const obj = input as KeyOrbitInputObj;
        if (typeof obj.yawDir === 'number' && Number.isFinite(obj.yawDir)) {
          yawDir = clamp(obj.yawDir, -1, 1);
        } else {
          const negYaw = Boolean(obj.left || obj.q || obj.ArrowLeft || obj.KeyQ);
          const posYaw = Boolean(obj.right || obj.e || obj.ArrowRight || obj.KeyE);
          yawDir = (posYaw ? 1 : 0) - (negYaw ? 1 : 0);
        }
        if (typeof obj.pitchDir === 'number' && Number.isFinite(obj.pitchDir)) {
          pitchDir = clamp(obj.pitchDir, -1, 1);
        } else {
          const negPitch = Boolean(obj.up || obj.ArrowUp);
          const posPitch = Boolean(obj.down || obj.ArrowDown);
          pitchDir = (posPitch ? 1 : 0) - (negPitch ? 1 : 0);
        }
      }

      if (yawDir === 0 && pitchDir === 0) return;
      const safeDt = Math.min(dt, 0.1);
      targetYaw += yawDir * keySpeed * safeDt;
      targetPitch = clamp(targetPitch + pitchDir * keySpeed * safeDt, minPitch, maxPitch);
      snapIfReduced(reducedMotionOverride);
    },
    stepGamepadOrbit(stickX, stickY, dt, reducedMotionOverride) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      const sx = Number.isFinite(stickX) ? clamp(stickX, -1, 1) : 0;
      const sy = Number.isFinite(stickY) ? clamp(stickY, -1, 1) : 0;
      const mag = Math.hypot(sx, sy);
      if (mag <= gamepadDeadzone) return;

      const scale = Math.min(1, (mag - gamepadDeadzone) / (1 - gamepadDeadzone)) / mag;
      const safeDt = Math.min(dt, 0.1);
      targetYaw += sx * scale * gamepadSpeed * safeDt;
      targetPitch = clamp(targetPitch + sy * scale * gamepadSpeed * safeDt, minPitch, maxPitch);
      snapIfReduced(reducedMotionOverride);
    },
    resetOrbit(reducedMotionOverride) {
      targetYaw = initYaw;
      targetPitch = initPitch;
      snapIfReduced(reducedMotionOverride);
    },
    stepDampedOrbit(dt, reducedMotionOverride) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      if (reducedMotionOverride ?? reducedMotion) {
        yaw = targetYaw;
        pitch = targetPitch;
        return;
      }
      const safeDt = Math.min(dt, 0.1);
      const alpha = 1 - Math.exp(-damping * safeDt);
      const dyaw = targetYaw - yaw;
      const dpitch = targetPitch - pitch;
      yaw = Math.abs(dyaw) < 1e-6 ? targetYaw : yaw + dyaw * alpha;
      pitch = clamp(Math.abs(dpitch) < 1e-6 ? targetPitch : pitch + dpitch * alpha, minPitch, maxPitch);
    },
    applyToCamera(camera, targetX = 0, targetY = ORBIT_CAMERA_TARGET_Y, targetZ = 0) {
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      camera.position.set(
        targetX + distance * cosP * sinY,
        targetY + distance * sinP,
        targetZ + distance * cosP * cosY,
      );
      camera.lookAt(targetX, targetY, targetZ);
    },
  };
}

export interface RigViewportRenderer {
  render(scene: THREE.Object3D, camera: THREE.Camera): void;
  setSize?(width: number, height: number, updateStyle?: boolean): void;
  setPixelRatio?(value: number): void;
  dispose?(): void;
  readonly backend?: { isWebGPUBackend?: boolean };
}

export interface RigViewportOptions {
  container?: HTMLElement | null;
  width?: number;
  height?: number;
  pixelRatio?: number;
  forceWebGL?: boolean;
  reducedMotion?: boolean;
  autoStart?: boolean;
  orbit?: RigOrbitOptions;
  scheduleFrame?: (cb: FrameRequestCallback) => number;
  cancelFrame?: (id: number) => void;
  createRenderer?: (canvas: HTMLCanvasElement, forceWebGL: boolean) => Promise<RigViewportRenderer>;
}

/** Read-only snapshot subset accepted by `RigViewport.sync()`. */
export interface RigViewportSyncState {
  readonly equipped?: Partial<Record<ItemSlot, Item | null>> | null;
  readonly character?: Pick<CharacterInfo, 'weaponClass' | 'hasWeapon'> | null;
  readonly ailments?: AilmentsSnapshot | null;
  readonly hp?: number;
  readonly hpMax?: number;
  readonly hpRatio?: number;
  readonly playerState?: PlayerAnim | string;
  readonly staticDebt?: number;
  readonly qualityTier?: TierName;
  readonly reducedMotion?: boolean;
  readonly weaponClass?: WeaponClass | null;
}

export interface RigViewportTelemetry {
  readonly active: boolean;
  readonly disposed: boolean;
  readonly loopScheduled: boolean;
  readonly tickCount: number;
  readonly renderCount: number;
  readonly backend: 'webgpu' | 'webgl2' | 'headless';
  readonly weaponClass: WeaponClass | null;
  readonly dominantAilment: AilmentId | null;
  readonly emissiveHex: number;
  readonly emissiveStrength: number;
  readonly lightHex: number;
  readonly lightIntensity: number;
  readonly maxCalibration: number;
  readonly equippedSlots: number;
}

export interface RigViewport {
  readonly el: HTMLElement | null;
  readonly canvas: HTMLCanvasElement | null;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly rigGroup: THREE.Group;
  readonly orbit: RigOrbitState;
  readonly weaponRig: WeaponMountRig;
  readonly glowRig: PlayerGlowRig;
  sync(state: RigViewportSyncState): void;
  setActive(open: boolean): void;
  isActive(): boolean;
  isLoopScheduled(): boolean;
  isDisposed(): boolean;
  tick(dtSeconds: number): boolean;
  resize(width: number, height: number): void;
  getTelemetry(): RigViewportTelemetry;
  dispose(): void;
}

interface CoutureRigParts {
  readonly rigGroup: THREE.Group;
  readonly handSocketR: THREE.Group;
  readonly slotMeshes: Readonly<Record<ArmorPreviewSlot, THREE.Mesh>>;
  readonly slotMaterials: Readonly<Record<ArmorPreviewSlot, THREE.MeshStandardNodeMaterial>>;
  readonly accentGlowMat: THREE.MeshStandardNodeMaterial;
  readonly visorMat: THREE.MeshPhysicalNodeMaterial;
  readonly dispose: () => void;
}

function buildCoutureK04Preview(): CoutureRigParts {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  // Strict 3-material PBR split + brushed titanium + glowing accent nodes.
  const ceramicMat = trackMat(
    new THREE.MeshPhysicalNodeMaterial({
      color: K04_COUTURE_PALETTE.ceramicHelmet,
      roughness: 0.1,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  ceramicMat.name = 'k04_preview_ceramic';

  const visorMat = trackMat(
    new THREE.MeshPhysicalNodeMaterial({
      color: K04_COUTURE_PALETTE.bubbleVisor,
      roughness: 0.1,
      metalness: 0.65,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      emissive: K04_COUTURE_PALETTE.baselineCyan,
      emissiveIntensity: 0.12,
    }),
  );
  visorMat.name = 'k04_preview_visor';

  const carapaceMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: K04_COUTURE_PALETTE.charcoalCarapace,
      roughness: 0.72,
      metalness: 0.18,
    }),
  );
  carapaceMat.name = 'k04_preview_carapace';

  const crimsonMat = trackMat(
    new THREE.MeshPhysicalNodeMaterial({
      color: K04_COUTURE_PALETTE.crimsonPauldron,
      roughness: 0.2,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );
  crimsonMat.name = 'k04_preview_crimson_pauldron';

  const liningMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: K04_COUTURE_PALETTE.coatLining,
      roughness: 0.58,
      metalness: 0.06,
    }),
  );
  liningMat.name = 'k04_preview_coat_lining';

  const titaniumMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: K04_COUTURE_PALETTE.brushedTitanium,
      roughness: 0.28,
      metalness: 0.82,
    }),
  );
  titaniumMat.name = 'k04_preview_titanium';

  const accentGlowMat = trackMat(
    new THREE.MeshStandardNodeMaterial({
      color: K04_COUTURE_PALETTE.baselineCyan,
      emissive: K04_COUTURE_PALETTE.baselineCyan,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.1,
    }),
  );
  accentGlowMat.name = 'k04_preview_accent_glow';

  const makeSlotMat = (slot: ArmorPreviewSlot): THREE.MeshStandardNodeMaterial => {
    const m = trackMat(
      new THREE.MeshStandardNodeMaterial({
        color: TIER_COLORS[1],
        emissive: TIER_COLORS[1],
        emissiveIntensity: 0.08,
        roughness: 0.32,
        metalness: 0.65,
      }),
    );
    m.name = `k04_slot_accent_${slot}`;
    return m;
  };

  const slotMaterials: Record<ArmorPreviewSlot, THREE.MeshStandardNodeMaterial> = {
    head: makeSlotMat('head'),
    chest: makeSlotMat('chest'),
    gloves: makeSlotMat('gloves'),
    boots: makeSlotMat('boots'),
    lanyard: makeSlotMat('lanyard'),
  };

  const rigGroup = new THREE.Group();
  rigGroup.name = 'k04_preview_rig';

  const addPart = (
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    rigGroup.add(m);
    return m;
  };

  // Pedestal turntable base
  addPart(
    'k04_turntable_plinth',
    trackGeo(new THREE.CylinderGeometry(0.46, 0.5, 0.04, 28)),
    carapaceMat,
    0,
    -0.02,
    0,
  );
  addPart(
    'k04_turntable_ring',
    trackGeo(new THREE.TorusGeometry(0.47, 0.008, 8, 36)),
    accentGlowMat,
    0,
    0.002,
    0,
    Math.PI / 2,
    0,
    0,
  );

  // Spherical glossy white ceramic helmet & bubble visor
  addPart('k04_helmet', trackGeo(new THREE.SphereGeometry(0.15, 24, 18)), ceramicMat, 0, 1.59, 0);
  addPart(
    'k04_visor',
    trackGeo(new THREE.SphereGeometry(0.132, 20, 14, -Math.PI * 0.42, Math.PI * 0.84, 0.25, 1.35)),
    visorMat,
    0,
    1.585,
    0.028,
  );
  addPart(
    'k04_visor_halo',
    trackGeo(new THREE.TorusGeometry(0.118, 0.006, 8, 28)),
    accentGlowMat,
    0,
    1.585,
    0.068,
  );

  // Matte charcoal carapace & crimson-lined split coat-tails
  addPart('k04_carapace', trackGeo(new THREE.BoxGeometry(0.32, 0.48, 0.2)), carapaceMat, 0, 1.18, 0);
  addPart('k04_collar', trackGeo(new THREE.CylinderGeometry(0.08, 0.105, 0.09, 16)), carapaceMat, 0, 1.44, 0);
  addPart(
    'k04_coat_left',
    trackGeo(new THREE.BoxGeometry(0.15, 0.56, 0.025)),
    carapaceMat,
    0.1,
    0.68,
    -0.095,
    0.08,
    0,
    -0.06,
  );
  addPart(
    'k04_coat_right',
    trackGeo(new THREE.BoxGeometry(0.15, 0.56, 0.025)),
    carapaceMat,
    -0.1,
    0.68,
    -0.095,
    0.08,
    0,
    0.06,
  );
  addPart(
    'k04_coat_lining_left',
    trackGeo(new THREE.BoxGeometry(0.135, 0.53, 0.01)),
    liningMat,
    0.1,
    0.68,
    -0.08,
    0.08,
    0,
    -0.06,
  );
  addPart(
    'k04_coat_lining_right',
    trackGeo(new THREE.BoxGeometry(0.135, 0.53, 0.01)),
    liningMat,
    -0.1,
    0.68,
    -0.08,
    0.08,
    0,
    0.06,
  );

  // Asymmetric arterial-crimson right pauldron (#FF2442) + secondary left shoulder cap
  addPart(
    'k04_pauldron_right',
    trackGeo(new THREE.SphereGeometry(0.115, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    crimsonMat,
    -0.23,
    1.36,
    0,
    0,
    0,
    0.28,
  );
  addPart(
    'k04_pauldron_left',
    trackGeo(new THREE.SphereGeometry(0.085, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    carapaceMat,
    0.21,
    1.35,
    0,
    0,
    0,
    -0.22,
  );

  // Arms + brushed titanium bracers
  addPart(
    'k04_arm_left',
    trackGeo(new THREE.CapsuleGeometry(0.042, 0.24, 6, 12)),
    carapaceMat,
    0.23,
    1.16,
    0.02,
    0.08,
    0,
    -0.12,
  );
  addPart(
    'k04_arm_right',
    trackGeo(new THREE.CapsuleGeometry(0.042, 0.24, 6, 12)),
    carapaceMat,
    -0.23,
    1.16,
    0.04,
    -0.22,
    0,
    0.12,
  );
  addPart(
    'k04_bracer_left',
    trackGeo(new THREE.CylinderGeometry(0.044, 0.036, 0.24, 14)),
    titaniumMat,
    0.26,
    0.92,
    0.04,
    -0.1,
    0,
    -0.08,
  );
  addPart(
    'k04_bracer_right',
    trackGeo(new THREE.CylinderGeometry(0.044, 0.036, 0.24, 14)),
    titaniumMat,
    -0.26,
    0.94,
    0.12,
    -0.42,
    0,
    0.08,
  );

  // Legs + brushed titanium greaves/boots
  addPart(
    'k04_thigh_left',
    trackGeo(new THREE.CapsuleGeometry(0.058, 0.32, 6, 12)),
    carapaceMat,
    0.1,
    0.66,
    0,
  );
  addPart(
    'k04_thigh_right',
    trackGeo(new THREE.CapsuleGeometry(0.058, 0.32, 6, 12)),
    carapaceMat,
    -0.1,
    0.66,
    0,
  );
  addPart(
    'k04_boot_left',
    trackGeo(new THREE.CylinderGeometry(0.052, 0.046, 0.38, 14)),
    titaniumMat,
    0.1,
    0.24,
    0.01,
  );
  addPart(
    'k04_boot_right',
    trackGeo(new THREE.CylinderGeometry(0.052, 0.046, 0.38, 14)),
    titaniumMat,
    -0.1,
    0.24,
    0.01,
  );
  addPart('k04_sole_left', trackGeo(new THREE.BoxGeometry(0.095, 0.05, 0.19)), carapaceMat, 0.1, 0.025, 0.04);
  addPart(
    'k04_sole_right',
    trackGeo(new THREE.BoxGeometry(0.095, 0.05, 0.19)),
    carapaceMat,
    -0.1,
    0.025,
    0.04,
  );

  // Equipment slot silhouette accents (toggle visibility + tier/calibration tint when equipped)
  const slotMeshes: Record<ArmorPreviewSlot, THREE.Mesh> = {
    head: addPart(
      'k04_slot_head_crest',
      trackGeo(new THREE.BoxGeometry(0.028, 0.085, 0.16)),
      slotMaterials.head,
      0,
      1.73,
      -0.01,
    ),
    chest: addPart(
      'k04_slot_chest_plate',
      trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.035)),
      slotMaterials.chest,
      0,
      1.22,
      0.108,
    ),
    gloves: addPart(
      'k04_slot_gloves_cuff',
      trackGeo(new THREE.TorusGeometry(0.046, 0.01, 8, 18)),
      slotMaterials.gloves,
      -0.27,
      0.86,
      0.17,
      Math.PI / 2 - 0.42,
      0,
      0,
    ),
    boots: addPart(
      'k04_slot_boots_greave',
      trackGeo(new THREE.BoxGeometry(0.085, 0.2, 0.04)),
      slotMaterials.boots,
      0.1,
      0.27,
      0.06,
    ),
    lanyard: addPart(
      'k04_slot_lanyard_tag',
      trackGeo(new THREE.BoxGeometry(0.055, 0.08, 0.018)),
      slotMaterials.lanyard,
      0.065,
      1.07,
      0.12,
      0,
      0,
      -0.12,
    ),
  };

  for (const slot of ARMOR_PREVIEW_SLOTS) {
    slotMeshes[slot].visible = false;
  }

  // Right-hand socket hosting the 5-weapon mount rig
  const handSocketR = new THREE.Group();
  handSocketR.name = 'k04_hand_r';
  handSocketR.position.set(-0.28, 0.84, 0.18);
  handSocketR.rotation.set(-0.18, 0.12, 0.06);
  rigGroup.add(handSocketR);

  return {
    rigGroup,
    handSocketR,
    slotMeshes,
    slotMaterials,
    accentGlowMat,
    visorMat,
    dispose() {
      for (const geo of geometries) geo.dispose();
      for (const mat of materials) mat.dispose();
    },
  };
}

function detectForceWebGL(explicit?: boolean): boolean {
  if (typeof explicit === 'boolean') return explicit;
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('forceWebGL') === '1';
  } catch {
    return false;
  }
}

function resolveWeaponClass(state: RigViewportSyncState): WeaponClass | null {
  if (state.weaponClass !== undefined) {
    return readEquippedWeaponClass(state.weaponClass);
  }
  if (state.equipped && 'weapon' in state.equipped) {
    return readEquippedWeaponClass(state.equipped.weapon);
  }
  if (state.character?.hasWeapon) {
    return readEquippedWeaponClass(state.character.weaponClass);
  }
  return null;
}

function resolveHpRatio(state: RigViewportSyncState): number {
  if (typeof state.hpRatio === 'number' && Number.isFinite(state.hpRatio)) {
    return clamp(state.hpRatio, 0, 1);
  }
  if (
    typeof state.hp === 'number' &&
    typeof state.hpMax === 'number' &&
    Number.isFinite(state.hp) &&
    Number.isFinite(state.hpMax) &&
    state.hpMax > 0
  ) {
    return clamp(state.hp / state.hpMax, 0, 1);
  }
  return 1;
}

/**
 * Creates the interactive orbital 3D K-04 Rig Viewport controller.
 * Starts paused until `setActive(true)` is called so closed tabs incur zero frame cost.
 */
export function createRigViewport(options: RigViewportOptions = {}): RigViewport {
  const width = Math.max(1, Math.floor(finiteOr(options.width, 280)));
  const height = Math.max(1, Math.floor(finiteOr(options.height, 340)));
  const forceWebGL = detectForceWebGL(options.forceWebGL);
  const initialReducedMotion =
    typeof options.reducedMotion === 'boolean'
      ? options.reducedMotion
      : isReducedMotion(options.container ?? undefined);

  const orbit = createRigOrbitState({
    ...options.orbit,
    reducedMotion: options.orbit?.reducedMotion ?? initialReducedMotion,
  });

  const scene = new THREE.Scene();
  scene.name = 'k04_rig_viewport_scene';
  scene.background = new THREE.Color(0x050608);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 25);
  camera.name = 'k04_rig_viewport_camera';
  orbit.applyToCamera(camera, 0, ORBIT_CAMERA_TARGET_Y, 0);

  // Crisp brutalist studio lighting
  const ambientLight = new THREE.AmbientLight(0xdce6f2, 0.45);
  ambientLight.name = 'k04_ambient_light';
  const keyLight = new THREE.DirectionalLight(0xf6f8fc, 1.85);
  keyLight.name = 'k04_key_light';
  keyLight.position.set(2.2, 3.2, 2.6);
  const rimLight = new THREE.DirectionalLight(K04_COUTURE_PALETTE.baselineCyan, 0.95);
  rimLight.name = 'k04_rim_light';
  rimLight.position.set(-2.4, 2.0, -2.2);
  scene.add(ambientLight, keyLight, rimLight);

  const couture = buildCoutureK04Preview();
  scene.add(couture.rigGroup);

  const weaponRig = createWeaponMountRig(couture.handSocketR);
  const glowRig = createPlayerGlowRig(scene);

  // Mutable snapshot state (copied by value into scalars to remain read-only and allocation-free per tick)
  let latestAilments: AilmentsSnapshot | null = null;
  let latestHpRatio = 1;
  let latestPlayerState: PlayerAnim | string = 'idle';
  let latestStaticDebt = 0;
  let latestQualityTier: TierName | undefined;
  let latestReducedMotion = initialReducedMotion;
  let maxCalibration = 0;
  let equippedSlotsCount = 0;
  let lastGlowState: PlayerGlowState = computePlayerGlowState({
    hpRatio: 1,
    time: 0,
    reducedMotion: initialReducedMotion,
  });

  // Loop & lifecycle state
  let active = false;
  let disposed = false;
  let rafId = 0;
  let lastNowMs = -1;
  let elapsedTime = 0;
  let tickCount = 0;
  let renderCount = 0;
  let backend: 'webgpu' | 'webgl2' | 'headless' = 'headless';
  let renderer: RigViewportRenderer | null = null;
  let rendererInitStarted = false;

  // Held-key bitmask (bits: 0=left, 1=right, 2=up, 3=down)
  let keyMask = 0;
  const keyFlags: KeyOrbitInputObj = { left: false, right: false, up: false, down: false };

  const scheduleFrameFn =
    options.scheduleFrame ??
    (typeof globalThis.requestAnimationFrame === 'function'
      ? (cb: FrameRequestCallback) => globalThis.requestAnimationFrame(cb)
      : null);
  const cancelFrameFn =
    options.cancelFrame ??
    (typeof globalThis.cancelAnimationFrame === 'function'
      ? (id: number) => globalThis.cancelAnimationFrame(id)
      : null);

  // Optional DOM / Canvas setup when running in a browser or DOM test harness
  let el: HTMLElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let abortController: AbortController | null = null;

  if (typeof document !== 'undefined' && options.container) {
    el = document.createElement('div');
    el.className = 'rig-viewport';
    el.tabIndex = 0;
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Unit K-04 3D Rig Viewport — drag or use Arrow/Q/E keys to orbit');
    el.setAttribute('data-testid', 'rig-viewport');
    el.dataset.rigActive = '0';

    canvas = document.createElement('canvas');
    canvas.className = 'rig-viewport-canvas';
    canvas.width = width;
    canvas.height = height;
    canvas.style.touchAction = 'none';
    el.appendChild(canvas);
    options.container.appendChild(el);
  }

  const applyGlowAtTime = (timeSec: number): void => {
    lastGlowState = computePlayerGlowState({
      ailments: latestAilments,
      hpRatio: latestHpRatio,
      time: timeSec,
      playerState: latestPlayerState,
      staticDebt: latestStaticDebt,
      qualityTier: latestQualityTier,
      reducedMotion: latestReducedMotion,
    });
    glowRig.sync(ORIGIN_POS, lastGlowState, couture.rigGroup);

    const calibrationBoost = (maxCalibration / MAX_CALIBRATION) * 0.22;
    const clampedEmissive = clamp(
      lastGlowState.emissiveStrength + calibrationBoost,
      0,
      RIG_PREVIEW_MAX_EMISSIVE,
    );
    couture.accentGlowMat.color.setHex(lastGlowState.emissiveHex);
    couture.accentGlowMat.emissive.setHex(lastGlowState.emissiveHex);
    couture.accentGlowMat.emissiveIntensity = clampedEmissive;
    couture.visorMat.emissive.setHex(lastGlowState.emissiveHex);
    couture.visorMat.emissiveIntensity = clamp(clampedEmissive * 0.35, 0.08, 0.35);
    rimLight.color.setHex(lastGlowState.lightHex);
  };

  const initRendererOnce = (): void => {
    if (rendererInitStarted || !canvas || disposed) return;
    rendererInitStarted = true;
    const targetCanvas = canvas;

    const finishSetup = (r: RigViewportRenderer): void => {
      if (disposed) {
        r.dispose?.();
        return;
      }
      renderer = r;
      const pr = finiteOr(
        options.pixelRatio,
        typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
      );
      renderer.setPixelRatio?.(pr);
      renderer.setSize?.(width, height, false);
      backend = r.backend?.isWebGPUBackend ? 'webgpu' : 'webgl2';
    };

    if (options.createRenderer) {
      void options
        .createRenderer(targetCanvas, forceWebGL)
        .then(finishSetup)
        .catch(() => {
          backend = 'headless';
        });
      return;
    }

    try {
      const webgpuRenderer = new THREE.WebGPURenderer({
        canvas: targetCanvas,
        antialias: false,
        forceWebGL,
        powerPreference: 'high-performance',
      });
      void webgpuRenderer
        .init()
        .then(() => finishSetup(webgpuRenderer as unknown as RigViewportRenderer))
        .catch(() => {
          backend = 'headless';
        });
    } catch {
      backend = 'headless';
    }
  };

  const pollConnectedGamepad = (dt: number): void => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad?.connected) continue;
      const axes = pad.axes;
      if (axes.length >= 4) {
        const rx = axes[2] ?? 0;
        const ry = axes[3] ?? 0;
        orbit.stepGamepadOrbit(rx, ry, dt);
        break;
      }
    }
  };

  const tick = (dtSeconds: number): boolean => {
    if (!active || disposed) return false;
    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? Math.min(dtSeconds, 0.1) : 0;
    elapsedTime += dt;
    tickCount += 1;

    if (keyMask !== 0 && dt > 0) {
      keyFlags.left = (keyMask & 1) !== 0;
      keyFlags.right = (keyMask & 2) !== 0;
      keyFlags.up = (keyMask & 4) !== 0;
      keyFlags.down = (keyMask & 8) !== 0;
      orbit.stepKeyOrbit(keyFlags, dt);
    }

    if (dt > 0) {
      pollConnectedGamepad(dt);
    }

    orbit.stepDampedOrbit(dt);
    orbit.applyToCamera(camera, 0, ORBIT_CAMERA_TARGET_Y, 0);

    couture.rigGroup.position.y = latestReducedMotion ? 0 : Math.sin(elapsedTime * 1.8) * 0.012;

    applyGlowAtTime(elapsedTime);

    if (renderer) {
      try {
        renderer.render(scene, camera);
        renderCount += 1;
      } catch {
        // Ignore headless render target failures in mocked environments
      }
    }

    return true;
  };

  const onFrame = (nowMs: number): void => {
    rafId = 0;
    if (!active || disposed) return;
    const dt = lastNowMs < 0 ? 1 / 60 : Math.max(0, (nowMs - lastNowMs) / 1000);
    lastNowMs = nowMs;
    tick(dt);
    if (active && !disposed && scheduleFrameFn) {
      rafId = scheduleFrameFn(onFrame);
    }
  };

  const scheduleNextLoop = (): void => {
    if (!active || disposed || rafId !== 0 || !scheduleFrameFn) return;
    rafId = scheduleFrameFn(onFrame);
  };

  const cancelLoop = (): void => {
    if (rafId !== 0) {
      cancelFrameFn?.(rafId);
      rafId = 0;
    }
    lastNowMs = -1;
  };

  // Bind DOM pointer/touch & keyboard orbit controls when mounted into a DOM container
  if (el && canvas) {
    abortController = new AbortController();
    const { signal } = abortController;
    let activePointerId: number | null = null;
    let lastPointerX = 0;
    let lastPointerY = 0;

    el.addEventListener(
      'pointerdown',
      (e: PointerEvent) => {
        if (!active || disposed) return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        activePointerId = e.pointerId;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        try {
          el?.setPointerCapture?.(e.pointerId);
        } catch {
          // Ignore synthetic PointerEvent capture errors in tests
        }
      },
      { signal },
    );

    el.addEventListener(
      'pointermove',
      (e: PointerEvent) => {
        if (!active || disposed || activePointerId !== e.pointerId) return;
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        orbit.dragDelta(dx, dy);
      },
      { signal },
    );

    const endPointer = (e: PointerEvent): void => {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      try {
        el?.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore
      }
    };

    el.addEventListener('pointerup', endPointer, { signal });
    el.addEventListener('pointercancel', endPointer, { signal });

    el.addEventListener(
      'keydown',
      (e: KeyboardEvent) => {
        if (!active || disposed) return;
        switch (e.key) {
          case 'ArrowLeft':
          case 'q':
          case 'Q':
            keyMask |= 1;
            orbit.stepKeyOrbit({ left: true }, 1 / 60);
            e.preventDefault();
            break;
          case 'ArrowRight':
          case 'e':
          case 'E':
            keyMask |= 2;
            orbit.stepKeyOrbit({ right: true }, 1 / 60);
            e.preventDefault();
            break;
          case 'ArrowUp':
            keyMask |= 4;
            orbit.stepKeyOrbit({ up: true }, 1 / 60);
            e.preventDefault();
            break;
          case 'ArrowDown':
            keyMask |= 8;
            orbit.stepKeyOrbit({ down: true }, 1 / 60);
            e.preventDefault();
            break;
          case 'r':
          case 'R':
          case 'Home':
            orbit.resetOrbit();
            e.preventDefault();
            break;
        }
      },
      { signal },
    );

    el.addEventListener(
      'keyup',
      (e: KeyboardEvent) => {
        switch (e.key) {
          case 'ArrowLeft':
          case 'q':
          case 'Q':
            keyMask &= ~1;
            break;
          case 'ArrowRight':
          case 'e':
          case 'E':
            keyMask &= ~2;
            break;
          case 'ArrowUp':
            keyMask &= ~4;
            break;
          case 'ArrowDown':
            keyMask &= ~8;
            break;
        }
      },
      { signal },
    );

    el.addEventListener(
      'blur',
      () => {
        keyMask = 0;
        activePointerId = null;
      },
      { signal },
    );
  }

  const sync = (state: RigViewportSyncState): void => {
    if (disposed) return;

    // 1. Live weapon silhouette swap (O(1), zero allocations)
    const nextWeapon = resolveWeaponClass(state);
    weaponRig.syncWeapon(nextWeapon);

    // 2. Read-only armor slot accents & calibration glow
    const eq = state.equipped;
    let peakCal = 0;
    let eqCount = 0;

    if (eq?.weapon) {
      eqCount += 1;
      if (eq.weapon.calibration > peakCal) peakCal = eq.weapon.calibration;
    }

    for (const slot of ARMOR_PREVIEW_SLOTS) {
      const item = eq?.[slot] ?? null;
      const mesh = couture.slotMeshes[slot];
      const mat = couture.slotMaterials[slot];
      if (item) {
        eqCount += 1;
        mesh.visible = true;
        const tierHex = TIER_COLORS[item.tier] ?? TIER_COLORS[1];
        const calRatio = clamp(item.calibration / MAX_CALIBRATION, 0, 1);
        if (item.calibration > peakCal) peakCal = item.calibration;
        mat.color.setHex(tierHex);
        mat.emissive.setHex(tierHex);
        mat.emissiveIntensity = clamp(0.12 + calRatio * 0.45, 0, 0.7);
      } else {
        mesh.visible = false;
      }
    }

    maxCalibration = clamp(peakCal, 0, MAX_CALIBRATION);
    equippedSlotsCount = eqCount;

    // 3. Read-only ailment & HP telemetry
    latestAilments = state.ailments ?? null;
    latestHpRatio = resolveHpRatio(state);
    latestPlayerState = state.playerState ?? 'idle';
    latestStaticDebt = Number.isFinite(state.staticDebt) ? (state.staticDebt as number) : 0;
    latestQualityTier = state.qualityTier;
    if (typeof state.reducedMotion === 'boolean') {
      latestReducedMotion = state.reducedMotion;
      orbit.setReducedMotion(state.reducedMotion);
    }

    applyGlowAtTime(elapsedTime);
  };

  const setActive = (open: boolean): void => {
    if (disposed) return;
    if (open) {
      if (active) return;
      active = true;
      if (el) el.dataset.rigActive = '1';
      initRendererOnce();
      orbit.applyToCamera(camera, 0, ORBIT_CAMERA_TARGET_Y, 0);
      scheduleNextLoop();
    } else {
      active = false;
      keyMask = 0;
      if (el) el.dataset.rigActive = '0';
      cancelLoop();
    }
  };

  const resize = (nextW: number, nextH: number): void => {
    if (disposed) return;
    const w = Math.max(1, Math.floor(finiteOr(nextW, width)));
    const h = Math.max(1, Math.floor(finiteOr(nextH, height)));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (canvas) {
      canvas.width = w;
      canvas.height = h;
    }
    renderer?.setSize?.(w, h, false);
  };

  const getTelemetry = (): RigViewportTelemetry => ({
    active,
    disposed,
    loopScheduled: rafId !== 0,
    tickCount,
    renderCount,
    backend,
    weaponClass: weaponRig.currentWeapon(),
    dominantAilment: lastGlowState.dominantAilment,
    emissiveHex: lastGlowState.emissiveHex,
    emissiveStrength: lastGlowState.emissiveStrength,
    lightHex: lastGlowState.lightHex,
    lightIntensity: lastGlowState.lightIntensity,
    maxCalibration,
    equippedSlots: equippedSlotsCount,
  });

  const dispose = (): void => {
    if (disposed) return;
    setActive(false);
    disposed = true;
    abortController?.abort();
    abortController = null;
    weaponRig.dispose();
    glowRig.dispose();
    couture.dispose();
    scene.clear();
    renderer?.dispose?.();
    renderer = null;
    el?.remove();
    el = null;
    canvas = null;
  };

  // Apply initial glow state so headless inspection has valid defaults
  applyGlowAtTime(0);

  if (options.autoStart) {
    setActive(true);
  }

  return {
    get el() {
      return el;
    },
    get canvas() {
      return canvas;
    },
    scene,
    camera,
    rigGroup: couture.rigGroup,
    orbit,
    weaponRig,
    glowRig,
    sync,
    setActive,
    isActive: () => active,
    isLoopScheduled: () => rafId !== 0,
    isDisposed: () => disposed,
    tick,
    resize,
    getTelemetry,
    dispose,
  };
}
