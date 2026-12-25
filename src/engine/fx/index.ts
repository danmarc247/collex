/**
 * Shared shader parts for effects. The only entry for other folders, next to its contract files.
 *
 * Includes TSL typing helpers, glow shapes, sine-free hashes, world-space billboards, puddle masks
 * and the procedural hexagonal paving grid.
 */
import {
  abs,
  cameraPosition,
  cross,
  dot,
  float,
  floor,
  fract,
  length,
  max,
  min,
  mx_noise_float,
  normalize,
  sin,
  smoothstep,
  step,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';

// --- TSL typing helpers ---

/**
 * The TSL typings of r187+ are precise per node class; effect helpers only need "some node that
 * behaves like a float / vec2 / vec3". These aliases keep helper signatures short and readable.
 */
export type FloatNode = Node<'float'>;
export type Vec2Node = Node<'vec2'>;
export type Vec3Node = Node<'vec3'>;
export type Vec4Node = Node<'vec4'>;

// --- Soft glow shapes (quad uv in [0, 1]^2) ---

/** Round falloff: 1 at the centre, 0 at the rim, shaped by `power` (2 = soft pool, 6 = hot core). */
export function softDisc(uv: Vec2Node, power: number): FloatNode {
  const d = length(uv.sub(0.5).mul(2));
  return float(1).sub(d).max(0).pow(power);
}

/** Ring of radius `r` (0..1 of the half size) and thickness `w`. */
export function ring(uv: Vec2Node, r: FloatNode, w: number): FloatNode {
  const d = length(uv.sub(0.5).mul(2));
  return smoothstep(float(w), float(0), d.sub(r).abs());
}

// --- Sine-free hash functions (stable on WebGPU and WebGL 2) ---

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

/** One random value in [0, 1) per scalar (an instance seed, a cycle counter). */
export function hash11(x: FloatNode): FloatNode {
  let p = fract(x.mul(0.1031));
  p = p.mul(p.add(33.33));
  p = p.mul(p.add(p));
  return fract(p);
}

// --- World-space vertex-stage billboards ---

const UP = vec3(0, 1, 0);

/** World position of a quad corner, upright and turned to the camera about the `axis` direction. */
export function axisBillboard(
  centre: Vec3Node,
  axis: Vec3Node,
  corner: Vec2Node,
  width: FloatNode,
  quadLength: FloatNode,
): Vec3Node {
  const toCam = normalize(cameraPosition.sub(centre));
  const right = normalize(cross(axis, toCam));
  return centre.add(right.mul(corner.x.mul(width))).add(axis.mul(corner.y.mul(quadLength)));
}

/** World position of a quad corner fully facing the camera. */
export function sphericalBillboard(centre: Vec3Node, corner: Vec2Node, size: FloatNode): Vec3Node {
  const toCam = normalize(cameraPosition.sub(centre));
  const right = normalize(cross(UP, toCam));
  const up = cross(toCam, right);
  return centre.add(right.mul(corner.x.mul(size))).add(up.mul(corner.y.mul(size)));
}

// --- Puddle mask (standing water in world xz) ---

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

// --- Procedural 2D hexagonal paving grid ---

export interface HexSample {
  edge: FloatNode;
  hash: FloatNode;
  vertex: FloatNode;
}

const HEX_R = vec2(1, 1.7320508);
const HEX_H = vec2(0.5, 0.8660254);

/** Exact distance to hex border (0.5 at edge, 0 at centre). */
function hexDist(p: Vec2Node): FloatNode {
  const a = abs(p);
  return max(dot(a, HEX_H), a.x) as FloatNode;
}

export function hexGrid(worldXZ: Vec2Node, scale = 0.72, grooveWidth = 0.055): HexSample {
  const p = worldXZ.mul(scale);
  // Two offset rectangular lattices; whichever centre is closer owns the hex.
  const a = p.sub(floor(p.div(HEX_R)).mul(HEX_R)).sub(HEX_H);
  const pShift = p.sub(HEX_H);
  const b = pShift.sub(floor(pShift.div(HEX_R)).mul(HEX_R)).sub(HEX_H);
  const useA = step(dot(a, a), dot(b, b));
  const gv = a.mul(useA).add(b.mul(float(1).sub(useA)));
  const id = p.sub(gv);

  const d = hexDist(gv);
  const edge = smoothstep(float(0.5 - grooveWidth), float(0.495), d) as FloatNode;
  const hash = fract(sin(dot(floor(id.mul(2).add(0.5)), vec2(127.1, 311.7))).mul(43758.5453)) as FloatNode;
  // Rare subtle marker near hex centre/corner on select tiles.
  const vertex = smoothstep(0.08, 0.02, min(abs(gv.x), abs(gv.y)).add(abs(d.sub(0.42)))) as FloatNode;
  return { edge, hash, vertex };
}
