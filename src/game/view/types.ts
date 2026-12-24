import type * as THREE from 'three/webgpu';
import type { Quality } from '../../engine/quality';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import type { FrameInfo } from '../contracts';

export type { FrameInfo } from '../contracts';

export interface HubOperatorAnchor {
  kind: import('../../sim/level').StationKind;
  x: number;
  z: number;
}

export interface HubCrewAnchor {
  id: import('../../sim/npc/crewCast').HubCrewId;
  x: number;
  z: number;
}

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
  /** Effects the Debug menu asks for. */
  effectPreview?: import('./actors/effectPreview').EffectPreview;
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
