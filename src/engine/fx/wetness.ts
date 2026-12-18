/**
 * Puddle mask: where standing water collects on a floor.
 *
 * Low-frequency noise in world xz (from the shared noise texture, so it is cheap and identical
 * on both backends), biased by how wet a surface is (flooded floors are one big puddle,
 * linoleum indoors only gets a few drips) and by extra local water (gutters along walls,
 * drains). The same function drives the floor material, the neon reflection streaks and the
 * rain splashes, so all three agree on where the water is.
 */
import { float, smoothstep, vec2 } from 'three/tsl';
import { sampleNoise } from './noiseTexture';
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
  const q = p.mul(shape.frequency / 6.5);
  const a = sampleNoise(q).r;
  const b = sampleNoise(q.mul(2.37).add(vec2(0.31, 0.77))).g;
  return a.mul(0.72).add(b.mul(0.28)).sub(0.5).mul(2.6);
}

/**
 * 0 (dry) to 1 (standing water). `bias` in about [-1, 1]: 1 floods everything, -1 dries
 * everything, 0 gives roughly a third of the floor under water.
 */
export function puddleMask(p: Vec2Node, bias: FloatNode, shape: PuddleShape = DEFAULT_PUDDLES): FloatNode {
  const n = puddleNoise(p, shape).add(bias);
  return smoothstep(float(0.18), float(0.18 + shape.rim), n);
}
