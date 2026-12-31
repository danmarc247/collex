/**
 * Walls between the camera and the player drop to a low edge, only close to the player (owner, 30 Dec 2026).
 * How low depends on the place alone, never on time: the way back is the way there. `lowShare` is the rule,
 * `lowShareNode` the same rule in the shader; both read the same two vectors.
 */
import { dot, float, max, mix, positionLocal, smoothstep, uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { FloatNode, Vec2Node, Vec3Node } from '../../../engine/fx';
import type { Level } from '../../../sim/level';
import { obstruction } from './obstruction';

export const LOW = {
  /** Height that stays, in metres. */
  edge: 0.35,
  /** Floor this close to the player comes into view, in metres. */
  clear: 1.05,
  /** Metres of walking in which a wall goes down, and the same with reduced motion. */
  fade: 0.8,
  calmFade: 0.3,
  /** Walls are down from here on towards the camera; the wall behind the player stays up. */
  front: 0.34,
  /** At most this much floor lies behind one wall: 3.4 m at the flattest view. */
  most: 4.7,
} as const;

interface Spot {
  readonly x: number;
  readonly z: number;
}

export interface LowWalls {
  /** Player (x, z) and direction to the camera (x, z). */
  readonly at: THREE.Vector4;
  /** Metres of floor that a full wall hides, then the fade and the fraction obstructed. */
  readonly span: THREE.Vector3;
}

/** `span.x` below zero: no wall is lowered yet. */
export const createLowWalls = (): LowWalls => ({
  at: new THREE.Vector4(0, 0, Math.SQRT1_2, Math.SQRT1_2),
  span: new THREE.Vector3(-1, LOW.fade, 0),
});

export function placeLowWalls(
  low: LowWalls,
  eye: { readonly x: number; readonly y: number; readonly z: number },
  player: Spot,
  wallTop: number,
  calm: boolean,
  level?: Level,
): void {
  const dx = eye.x - player.x;
  const dz = eye.z - player.z;
  const flat = Math.hypot(dx, dz);
  // Straight from above there is no direction: the last one stays.
  if (flat > 0.01) low.at.set(player.x, player.z, dx / flat, dz / flat);
  else low.at.set(player.x, player.z, low.at.z, low.at.w);
  const length = Math.min(LOW.most, (flat * wallTop) / Math.max(1, eye.y));
  low.span.set(
    length,
    calm ? LOW.calmFade : LOW.fade,
    level ? obstruction(level, player.x, player.z, low.at.z, low.at.w, length) : 1,
  );
}

const smooth = (lo: number, hi: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** 0 full height .. 1 down to the edge. */
export function lowShare({ at, span }: LowWalls, x: number, z: number): number {
  if (span.x < 0) return 0;
  const dx = x - at.x;
  const dz = z - at.y;
  const along = dx * at.z + dz * at.w;
  const across = dx * at.w - dz * at.z;
  const beyond = Math.max(0, along - span.x);
  const front = Math.min(1, Math.max(0, along / Math.min(LOW.front, span.y)));
  return span.z * front * (1 - smooth(LOW.clear, LOW.clear + span.y, Math.hypot(across, beyond)));
}

export const lowHeight = (low: LowWalls, x: number, z: number, wallTop: number): number =>
  wallTop + (Math.min(wallTop, LOW.edge) - wallTop) * lowShare(low, x, z);

export type LowNode = (place: Vec2Node) => FloatNode;

export function lowShareNode(low: LowWalls): LowNode {
  const at = uniform(low.at);
  const span = uniform(low.span);
  return (place) => {
    const d = place.sub(at.xy);
    const along = dot(d, at.zw);
    const across = d.x.mul(at.w).sub(d.y.mul(at.z));
    const beyond = max(along.sub(span.x), 0);
    const off = across.mul(across).add(beyond.mul(beyond)).sqrt();
    const front = along.div(span.y.min(LOW.front)).clamp(0, 1);
    const near = float(1).sub(smoothstep(LOW.clear, span.y.add(LOW.clear), off));
    return front.mul(near).mul(span.z) as unknown as FloatNode;
  };
}

/** Moves the vertices down. The shadow keeps the full wall, so the floor keeps its light. */
export function lowerWalls(material: THREE.NodeMaterial, share: LowNode): void {
  const { x, y, z } = positionLocal;
  const down = mix(y, y.min(LOW.edge), share(positionLocal.xz as unknown as Vec2Node));
  material.positionNode = vec3(x, down, z) as unknown as Vec3Node;
  material.castShadowPositionNode = positionLocal;
}
