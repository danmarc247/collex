/** Options and interface of the End Boss telegraph renderer. */

import type * as THREE from 'three/webgpu';
import type {
  BossAttackInstance,
  BossPatternId,
  BossTelegraphSegment,
} from '../../../../../sim/ai/bossChoreography';
import type { AnimatedMeshLine } from '../../meshLines';

export interface BossTelegraphRendererOptions {
  /** Initial viewport resolution `[width, height]` in pixels for `Line2` raycasting/sizing. */
  readonly resolution?: readonly [number, number];
  /** Vertical elevation (m) for ground-plane telegraphs (`cleave_sweep`, `ground_fissure`). Default `TELEGRAPH.lift`. */
  readonly groundY?: number;
  /** Vertical elevation (m) for `halo_charge` concentric core rings. Default `2.05`. */
  readonly coreY?: number;
  /** Vertical elevation (m) for `piercing_lance` lock-on beam lines. Default `1.25`. */
  readonly lanceY?: number;
}

export interface BossTelegraphActivateOptions {
  /** Boss world origin X (m). Default `0`. */
  readonly originX?: number;
  /** Boss world origin Z (m). Default `0`. */
  readonly originZ?: number;
  /** Facing / aim angle in radians (`0` = `+Z`, `Math.atan2(dx, dz)`). Default `0`. */
  readonly angle?: number;
  /** Pattern reach / outer radius / beam length (m). */
  readonly rangeMeters?: number;
  /** Inner safe radius (m) for `halo_charge` / `ground_fissure`. */
  readonly innerRadiusMeters?: number;
  /** Angular width in radians for `cleave_sweep` / `ground_fissure`. */
  readonly arcRad?: number;
  /** Number of sub-elements (ribbons, rings, rays, or primary fissure branches). */
  readonly subCount?: number;
  /** Deterministic seed for jagged `ground_fissure` fracture offsets. Default `1`. */
  readonly seed?: number;
  /** Initial normalized reveal progress `[0, 1]`. Default `1`. */
  readonly progress?: number;
  /** Optional precomputed segments from `BossAttackInstance`. */
  readonly segments?: readonly BossTelegraphSegment[];
}

export interface BossTelegraphRenderer {
  readonly group: THREE.Group;
  readonly patternGroups: Readonly<Record<BossPatternId, THREE.Group>>;
  readonly lines: readonly AnimatedMeshLine[];
  readonly activePattern: BossPatternId | null;
  readonly isActive: boolean;
  readonly disposed: boolean;
  readonly progress: number;
  /** Activates one telegraph pattern and hides the other three. */
  activate(pattern: BossPatternId, opts?: BossTelegraphActivateOptions): void;
  /** Syncs the renderer with a `BossAttackInstance` from `src/sim/ai/bossChoreography.ts` (or clears if `null`). */
  syncAttack(attack: BossAttackInstance | null, progress?: number): void;
  /** Updates reveal progress `[0, 1]` on the currently active pattern's lines. */
  setProgress(progress: number): void;
  /** Explicitly toggles visibility of a pattern group. */
  setPatternVisible(pattern: BossPatternId, visible: boolean): void;
  /** Returns all pooled `AnimatedMeshLine` primitives for a pattern (or all patterns). */
  getPatternLines(pattern: BossPatternId): readonly AnimatedMeshLine[];
  /** Hides all telegraph patterns and resets active state cleanly. */
  clear(): void;
  /** Advances active telegraph animations deterministically with zero allocations. */
  update(time: number): void;
  /** Updates viewport resolution across all pooled `Line2` primitives with zero allocations. */
  resize(width: number, height: number): void;
  /** Detaches from parent and disposes all geometry and material resources (idempotent). */
  dispose(): void;
}
