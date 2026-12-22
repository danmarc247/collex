/** Input and interface of the phase-shift rings. */

import type * as THREE from 'three/webgpu';
import type { PhaseShiftRingTelegraph, Sector1ZoneBossId } from '../../../../../sim/systems/bossChoreography';

export interface PhaseShiftRingInput {
  readonly zoneId?: Sector1ZoneBossId | string;
  readonly sector2ZoneId?: string;
  readonly bossArchetype?: string;
  readonly ringAccentHex?: number;
  readonly originX?: number;
  readonly originZ?: number;
  readonly x?: number;
  readonly z?: number;
  readonly radiusMeters?: number;
  readonly remainingTicks?: number;
  readonly totalTicks?: number;
  readonly progress?: number;
  readonly active?: boolean;
}

export interface PhaseShiftShockwaveRendererOptions {
  readonly parent?: THREE.Object3D;
  readonly resolution?: readonly [number, number];
  readonly groundY?: number;
}

export interface PhaseShiftShockwaveRenderer {
  readonly group: THREE.Group;
  readonly capacity: number;
  readonly disposed: boolean;
  sync(
    rings:
      | PhaseShiftRingInput
      | PhaseShiftRingTelegraph
      | readonly (PhaseShiftRingInput | PhaseShiftRingTelegraph)[]
      | null
      | undefined,
  ): void;
  update(time: number): void;
  resize(width: number, height: number): void;
  activeCount(): number;
  dispose(): void;
}
