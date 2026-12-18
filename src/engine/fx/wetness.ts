/**
 * Puddle mask: where standing water collects on a floor.
 *
 * Low-frequency gradient noise in world xz, biased by how wet a surface is (flooded floors are
 * one big puddle, linoleum indoors only gets a few drips). The same function drives the floor
 * material, the neon reflection streaks and the rain splashes, so all three agree on where the
 * water is.
 */
import { float, mx_noise_float, smoothstep, vec2 } from 'three/tsl';
import type { FloatNode, Vec2Node } from './tsl';

export interface PuddleShape {
  /** Noise frequency in 1/m: lower means larger puddles. */
  frequency: number;
  /** Softness of the puddle rim (noise units). */
  rim: number;
}

export const DEFAULT_PUDDLES: PuddleShape = { frequency: 0.19, rim: 0.12 };

/** Raw puddle noise in about [-1, 1]. */
export function puddleNoise(p: Vec2Node, shape: PuddleShape = DEFAULT_PUDDLES): FloatNode {
  const q = p.mul(shape.frequency);
  const n1 = mx_noise_float(q);
  const n2 = mx_noise_float(q.mul(2.37).add(vec2(17.1, -3.3)));
  const n3 = mx_noise_float(q.mul(6.1).add(vec2(-8.2, 5.9)));
  return n1.mul(0.62).add(n2.mul(0.28)).add(n3.mul(0.1));
}

/**
 * 0 (dry) to 1 (standing water). `bias` in about [-1, 1]: 1 floods everything, -1 dries
 * everything, 0 gives roughly a third of the floor under water.
 */
export function puddleMask(p: Vec2Node, bias: FloatNode, shape: PuddleShape = DEFAULT_PUDDLES): FloatNode {
  const n = puddleNoise(p, shape).add(bias);
  return smoothstep(float(0.18), float(0.18 + shape.rim), n);
}
