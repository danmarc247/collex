/** Options and interface of the Sector II telegraph renderer. */

import type * as THREE from 'three/webgpu';
import type { BossAttackInstance } from '../../../../../sim/ai/bossChoreography';
import type {
  LiveBossAttackTelegraph,
  Sector2CapstonePatternId,
} from '../../../../../sim/systems/bossChoreography';
import type { AnimatedMeshLine } from '../../meshLines';
import type { Sector2CapstoneTelegraphPatternId } from './patterns';

export interface Sector2CapstoneTelegraphActivateOptions {
  readonly x?: number;
  readonly z?: number;
  readonly angle?: number;
  readonly range?: number;
  readonly arcRad?: number;
  readonly progress?: number;
}

export interface Sector2BossTelegraphRendererOptions {
  readonly parent?: THREE.Object3D;
  readonly resolution?: readonly [number, number];
  readonly groundY?: number;
}

export interface Sector2BossTelegraphRenderer {
  readonly group: THREE.Group;
  readonly patternGroups: Readonly<Record<Sector2CapstoneTelegraphPatternId, THREE.Group>>;
  readonly lines: readonly AnimatedMeshLine[];
  readonly disposed: boolean;
  activate(pattern: Sector2CapstoneTelegraphPatternId, opts?: Sector2CapstoneTelegraphActivateOptions): void;
  syncLiveTelegraph(telegraph: LiveBossAttackTelegraph | null): void;
  syncAttack(
    attack: BossAttackInstance | null,
    patternHint?: Sector2CapstonePatternId | string,
    progress?: number,
  ): void;
  activePattern(): Sector2CapstoneTelegraphPatternId | null;
  clear(): void;
  update(time: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}
