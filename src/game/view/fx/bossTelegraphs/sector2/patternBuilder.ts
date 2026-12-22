/** What builds the lines of one Sector II pattern. All are drawn at size 1 and scaled to the attack. */

import type * as THREE from 'three/webgpu';
import type { AnimatedMeshLine } from '../../meshLines';
import type { Sector2BossTelegraphRendererOptions } from './types';

/** Adds the lines of a pattern to its group and returns them in the order they were created. */
export type PatternBuilder = (
  group: THREE.Group,
  groundY: number,
  resolution: Sector2BossTelegraphRendererOptions['resolution'],
) => AnimatedMeshLine[];
