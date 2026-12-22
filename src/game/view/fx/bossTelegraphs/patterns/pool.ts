/** What the four pattern pools share: a group, its lines, and how an attack is laid out on them. */

import type * as THREE from 'three/webgpu';
import type { AnimatedMeshLine } from '../../meshLines';
import { finiteOr } from '../numbers';
import type { BossTelegraphActivateOptions, BossTelegraphRendererOptions } from './types';

export interface PatternPool {
  readonly group: THREE.Group;
  readonly lines: readonly AnimatedMeshLine[];
  /** Moves the group to the attack, rewrites the points and shows as many lines as it needs. */
  configure(opts: BossTelegraphActivateOptions): void;
  /** Motion of a visible line on top of its own dash and pulse. */
  animate?(line: AnimatedMeshLine, index: number, time: number): void;
}

export interface PatternPoolOptions {
  readonly group: THREE.Group;
  /** Height of the lines above the floor (m). */
  readonly y: number;
  readonly resolution: BossTelegraphRendererOptions['resolution'];
}

/** Number of lines to show: one per precomputed segment, else the requested count, within the pool. */
export function lineCount(opts: BossTelegraphActivateOptions, max: number, fallback: number): number {
  const segs = opts.segments;
  return Math.max(
    1,
    Math.min(max, segs && segs.length > 0 ? segs.length : Math.round(finiteOr(opts.subCount, fallback))),
  );
}

/** Moves a pattern group to the attack origin, turns it, and shows it. */
export function placeGroup(group: THREE.Group, opts: BossTelegraphActivateOptions, angle: number): void {
  group.position.set(finiteOr(opts.originX, 0), 0, finiteOr(opts.originZ, 0));
  group.rotation.set(0, angle, 0);
  group.visible = true;
}
