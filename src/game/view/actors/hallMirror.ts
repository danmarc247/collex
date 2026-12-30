/**
 * What a black polished body mirrors in a white hall: a pale ceiling, one thin line where wall and floor meet, and the
 * floor below. The surroundings that all other surfaces mirror are a dark street with neon signs, which a white Zone does
 * not have. Drawn from the direction alone: no pass, no texture. Gives nothing on dark floors and on matt surfaces.
 */
import {
  cameraWorldMatrix,
  clamp,
  dot,
  exp,
  float,
  positionViewDirection,
  pow,
  smoothstep,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { whiteFloor } from './hitTone';

type F = Node<'float'>;
type V = Node<'vec3'>;

export const HALL = {
  /** Heights of the mirrored ray, -1 to 1, between which the ceiling and the floor come in. */
  ceiling: [0.8, 0.9],
  floor: [-0.12, -0.5],
  /** Where the line of the horizon lies, and its width. */
  line: 0.16,
  thin: 0.035,
  /** Brightness of each, before the angle counts. */
  bright: { ceiling: 0.34, floor: 0.07, line: 0.42 },
  /** The light of the white Zones, a little cool. */
  tone: [0.84, 0.86, 0.92],
  /** Up to the first roughness it is a mirror, from the second on it shows nothing. */
  rough: [0.16, 0.34],
} as const;

/** Light to add. `normal` in view space. */
export function hallMirror(normal: V, rough: F): V {
  const ray = positionViewDirection.negate().reflect(normal).transformDirection(cameraWorldMatrix);
  const { bright } = HALL;
  const ceiling = smoothstep(HALL.ceiling[0], HALL.ceiling[1], ray.y).mul(bright.ceiling);
  const floor = smoothstep(HALL.floor[0], HALL.floor[1], ray.y).mul(bright.floor);
  const off = ray.y.sub(HALL.line).div(HALL.thin);
  const line = exp(off.mul(off).negate()).mul(bright.line);
  // A black mirror shows more of the room towards its outline.
  const facing = clamp(dot(normal, positionViewDirection), 0, 1);
  const more = pow(facing.oneMinus(), 3).mul(0.9).add(0.55);
  const polish = smoothstep(HALL.rough[0], HALL.rough[1], rough).oneMinus();
  return vec3(...HALL.tone).mul(
    ceiling.add(floor, line).mul(more).min(float(0.8)).mul(polish, whiteFloor),
  ) as unknown as V;
}
