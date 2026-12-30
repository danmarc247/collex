import type * as THREE from 'three/webgpu';
import type { Quality } from '../../engine/quality';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import type { FrameInfo } from '../contracts';
import type { HubCrewAnchor, HubOperatorAnchor } from '../contracts/shiftContact';
import type { AirSound } from './level/weather/airSound';

export type { FrameInfo } from '../contracts';
export type { HubCrewAnchor, HubOperatorAnchor } from '../contracts/shiftContact';

/** Shared by all view modules. Views read the simulation and never write to it. */
export interface ViewContext {
  loot?: import('../lootPresentation').LootDecisions;
  hubOperators?: readonly HubOperatorAnchor[];
  hubCrew?: readonly HubCrewAnchor[];
  renderer: THREE.WebGPURenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  quality: Quality;
  /** True with ?test=1: no wall clock, no unseeded randomness, alpha is always 1. */
  testMode: boolean;
  reducedMotion: boolean;
  /** Lights only dim slowly and no effect flashes (Settings). */
  reduceFlashing?: boolean;
  /** Toggle for 3D floating combat numbers and special event text (Settings). */
  combatText?: boolean;
  /** Steam, sparks and short circuits that start in this picture. The sound of the frame empties it. */
  airSounds?: AirSound[];
  /** Feet of the player that came down since the last picture (hero-motion). The sound of the frame empties it. */
  footfalls?: Footfall[];
  /** What breaking furniture asks of the effects, and what it has to keep clear. */
  breakup?: import('./level/props/breakup/cues').BreakupLink;
  /** Effects the Debug menu asks for. */
  effectPreview?: import('./actors/effectPreview').EffectPreview;
}

/** A foot of the player that came down. */
export interface Footfall {
  readonly foot: 'l' | 'r';
  readonly x: number;
  readonly z: number;
}

/** A view module: built for one level, updated once per rendered frame, disposed on level change. */
export interface View {
  /**
   * @param sim read-only
   * @param events simulation events since the previous rendered frame, in order
   */
  update(sim: Sim, events: readonly SimEvent[], frame: FrameInfo): void;
  dispose(): void;
}
