/** Movement of the parts that hang on nothing. Follows from the time of the game alone. */
import * as THREE from 'three/webgpu';
import type { ItemSlot } from '../../../../../sim/items';

type Three = readonly [number, number, number];

/** One entry per moving part, in metres and radians (scripts/blender/impossible/kit.py, `moving`). */
export interface Movement {
  readonly pivot: Three;
  readonly axis: Three;
  /** Round and round, there and back around the axis, or there and back along it. */
  readonly kind: 'turn' | 'sway' | 'drift' | 'still';
  /** Radians a second. */
  readonly speed: number;
  readonly reach: number;
  readonly phase: number;
  /** Armour: the joint of the hero it hangs on, and the piece it belongs to. */
  readonly bone?: string;
  readonly slot?: ItemSlot;
}

/** What a model file says about itself. */
export interface ImpossibleFacts {
  readonly kind: string;
  readonly tier: 5 | 6;
  readonly idea: string;
  /** Each part that no machine could have. */
  readonly cannot: readonly string[];
  readonly moves: readonly Movement[];
  readonly triangles: number;
}

const axis = new THREE.Vector3();

/** `time` in seconds; null lets everything stand at its place. `parts[i]` belongs to `moves[i]`. */
export function poseParts(parts: readonly THREE.Object3D[], moves: readonly Movement[], time: number | null) {
  for (const [i, m] of moves.entries()) {
    const part = parts[i];
    if (!part) continue;
    part.position.set(...m.pivot);
    part.quaternion.identity();
    if (time === null || m.kind === 'still') continue;
    const at = m.speed * time + m.phase;
    axis.set(...m.axis);
    if (m.kind === 'drift') part.position.addScaledVector(axis, m.reach * Math.sin(at));
    else
      part.quaternion.setFromAxisAngle(axis, m.kind === 'turn' ? at % (Math.PI * 2) : m.reach * Math.sin(at));
  }
}
