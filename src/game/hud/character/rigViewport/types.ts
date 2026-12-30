/** Options, input and interface of the rig viewport. */

import type * as THREE from 'three/webgpu';
import type { TierName } from '../../../../engine/quality';
import type { Item, ItemSlot, WeaponClass } from '../../../../sim/items';
import type { AilmentId, AilmentsSnapshot } from '../../../../sim/systems';
import type { PlayerAnim } from '../../../../sim/world/traits';
import type { HeroFigure, HeroLevel } from '../../../view/actors/heroFile';
import type { PlayerGlowRig } from '../../../view/actors/playerGlow';
import type { WeaponMountRig } from '../../../view/actors/weaponMounts';
import type { CharacterInfo } from '../characterMath';
import type { RigOrbitOptions, RigOrbitState } from './orbit';

export interface RigViewportRenderer {
  render(scene: THREE.Object3D, camera: THREE.Camera): void;
  initTexture?(texture: THREE.Texture): void;
  compileAsync?(scene: THREE.Object3D, camera: THREE.Camera): Promise<unknown>;
  setSize?(width: number, height: number, updateStyle?: boolean): void;
  setPixelRatio?(value: number): void;
  frameAutoUpdate?: boolean;
  dispose?(): void | Promise<void>;
  readonly backend?: { isWebGPUBackend?: boolean };
}

export interface RigViewportOptions {
  container?: HTMLElement | null;
  width?: number;
  height?: number;
  pixelRatio?: number;
  forceWebGL?: boolean;
  /** Called after a failed renderer has released the viewport and its frame loop. */
  onRendererFailure?: () => void;
  reducedMotion?: boolean;
  autoStart?: boolean;
  orbit?: RigOrbitOptions;
  scheduleFrame?: (cb: FrameRequestCallback) => number;
  cancelFrame?: (id: number) => void;
  /** Where the figure comes from; tests bring their own. */
  loadFigure?: (level: HeroLevel) => Promise<HeroFigure>;
  createRenderer?: (canvas: HTMLCanvasElement, forceWebGL: boolean) => Promise<RigViewportRenderer>;
}

/** Read-only snapshot subset accepted by `RigViewport.sync()`. */
export interface RigViewportSyncState {
  readonly equipped?: Partial<Record<ItemSlot, Item | null>> | null;
  readonly character?: Pick<CharacterInfo, 'weaponClass' | 'hasWeapon' | 'chassisProfileId'> | null;
  readonly ailments?: AilmentsSnapshot | null;
  readonly hp?: number;
  readonly hpMax?: number;
  readonly hpRatio?: number;
  readonly playerState?: PlayerAnim | string;
  readonly staticDebt?: number;
  readonly qualityTier?: TierName;
  readonly reducedMotion?: boolean;
  readonly reduceFlashing?: boolean;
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
  /** Loads and draws everything once, hidden. `idle` gives time back between two steps, until the view opens. */
  prepare(idle: () => Promise<void>): Promise<void>;
  isActive(): boolean;
  isLoopScheduled(): boolean;
  isDisposed(): boolean;
  tick(dtSeconds: number): boolean;
  resize(width: number, height: number): void;
  getTelemetry(): RigViewportTelemetry;
  dispose(): void;
}
