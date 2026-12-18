/**
 * Hash functions for TSL effects: cheap, sine-free, stable on both backends (WebGPU, WebGL 2).
 *
 * Use them to give every cell of a procedural grid (rain ripples, grate slots, sparkles) its own
 * deterministic random values. Inputs are world-space or cell coordinates; outputs are in [0, 1).
 * The arithmetic follows the well-known "hash without sine" construction.
 */
import { dot, fract, vec2, vec3 } from 'three/tsl';
import type { FloatNode, Vec2Node, Vec3Node } from './tsl';

/** One random value in [0, 1) per 2D coordinate. */
export function hash12(p: Vec2Node): FloatNode {
  let p3 = fract(vec3(p.x, p.y, p.x).mul(0.1031));
  p3 = p3.add(dot(p3, vec3(p3.y, p3.z, p3.x).add(33.33)));
  return fract(p3.x.add(p3.y).mul(p3.z));
}

/** Two random values in [0, 1) per 2D coordinate. */
export function hash22(p: Vec2Node): Vec2Node {
  let p3 = fract(vec3(p.x, p.y, p.x).mul(vec3(0.1031, 0.103, 0.0973)));
  p3 = p3.add(dot(p3, vec3(p3.y, p3.z, p3.x).add(33.33)));
  return fract(vec2(p3.x.add(p3.y).mul(p3.z), p3.x.add(p3.z).mul(p3.y)));
}

/** Three random values in [0, 1) per 2D coordinate. */
export function hash32(p: Vec2Node): Vec3Node {
  let p3 = fract(vec3(p.x, p.y, p.x).mul(vec3(0.1031, 0.103, 0.0973)));
  p3 = p3.add(dot(p3, vec3(p3.y, p3.x, p3.z).add(33.33)));
  return fract(vec3(p3.x.add(p3.y).mul(p3.z), p3.x.add(p3.z).mul(p3.y), p3.y.add(p3.z).mul(p3.x)));
}

/** One random value in [0, 1) per scalar (an instance seed, a cycle counter). */
export function hash11(x: FloatNode): FloatNode {
  let p = fract(x.mul(0.1031));
  p = p.mul(p.add(33.33));
  p = p.mul(p.add(p));
  return fract(p);
}
