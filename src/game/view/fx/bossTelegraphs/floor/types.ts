/** Pool size, colours and input shapes of the floor telegraphs. */

import type * as THREE from 'three/webgpu';
import type {
  BossPatternId,
  Sector1BossPatternId,
  Sector1BossTelegraph,
  Sector1HazardZone,
} from '../../../../../sim/ai/bossChoreography';
import { PAL } from '../../fx-tuning';

export const POOL_SIZE = 16;
export const FLOOR_TELEGRAPH_SEGMENTS = 48;
export const FLOOR_TELEGRAPH_MIN_WINDUP_STEPS = 30;

export const FLOOR_TELEGRAPH_PALETTE = {
  crimson: PAL.crimson,
  crimsonBright: 0xff2442,
  amber: PAL.amber,
  moltenCore: 0xff6a1f,
  moltenRim: 0xff2a1a,
} as const;

export type FloorTelegraphKind = 'slam' | 'cone' | 'hazard';

/**
 * Read-only floor telegraph descriptor compatible with `Sector1BossTelegraph`
 * and general enemy telegraph snapshots.
 */
export interface FloorTelegraphInput {
  readonly shape?: 'circle' | 'slam' | 'cone' | 'sweep' | 'hazard' | string;
  readonly kind?: FloorTelegraphKind | string;
  readonly pattern?: Sector1BossPatternId | BossPatternId | string;
  readonly isHeavySlam?: boolean;
  readonly active?: boolean;
  readonly x?: number;
  readonly z?: number;
  readonly originX?: number;
  readonly originZ?: number;
  readonly angle?: number;
  readonly radiusMeters?: number;
  readonly rangeMeters?: number;
  readonly radius?: number;
  readonly range?: number;
  readonly arcRad?: number;
  readonly arc?: number;
  readonly windupSteps?: number;
  readonly steps?: number;
  readonly elapsedSteps?: number;
  readonly statusStep?: number;
  readonly step?: number;
  readonly remainingSteps?: number;
  readonly progress?: number;
}

/** Read-only molten floor hazard descriptor compatible with `Sector1HazardZone`. */
export interface FloorHazardInput {
  readonly kind?: string;
  readonly x: number;
  readonly z: number;
  readonly radiusMeters?: number;
  readonly radius?: number;
  readonly remainingSteps?: number;
  readonly maxSteps?: number;
  readonly active?: boolean;
}

export interface BossTelegraphPool {
  readonly group: THREE.Group;
  readonly capacity: number;
  readonly disposed: boolean;
  sync(
    activeTelegraphs:
      | FloorTelegraphInput
      | Sector1BossTelegraph
      | readonly (FloorTelegraphInput | Sector1BossTelegraph)[]
      | null
      | undefined,
    hazards?: readonly (FloorHazardInput | Sector1HazardZone)[] | null,
  ): void;
  activeCount(): number;
  dispose(): void;
}
