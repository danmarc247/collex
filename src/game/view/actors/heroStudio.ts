/**
 * The light K-04's own material needs on the character screen: one narrow lamp bar that polished parts mirror, and an
 * edge in the palette of the Zone. The bar stands far away, so its streak is one line over helmet, shoulders and knees.
 */
import {
  cameraWorldMatrix,
  dot,
  exp,
  float,
  length,
  max,
  positionViewDirection,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ZONE_PALETTES } from '../level/harmony/zonePalettes';
import type { TilesetId } from '../level/tilesets';

type F = THREE.Node<'float'>;
type V = THREE.Node<'vec3'>;

/** `wide`: of the bar, seen from the figure. `ends`: how far up and down it reaches, as steepness of a ray. */
const BAR = {
  color: 0xdce8f5,
  gain: 2.6,
  most: 0.9,
  wide: 0.075,
  ends: [-1.1, 1.5],
  rough: [0.2, 0.36],
} as const;

/** Directions in the world; whoever draws the figure turns them with the camera. */
export interface HeroStudio {
  /** Where the edge light comes from. */
  readonly edge: THREE.UniformNode<'vec3', THREE.Vector3>;
  /** Where the bar stands: x and z, length 1. */
  readonly bar: THREE.UniformNode<'vec2', THREE.Vector2>;
}

export const createHeroStudio = (): HeroStudio => ({
  edge: uniform(new THREE.Vector3(0, 0, -1)),
  bar: uniform(new THREE.Vector2(0, 1)),
});

/** The hue of signs in the Zone K-04 stands in. */
export const studioEdge = uniform(new THREE.Color(ZONE_PALETTES.corroded_noir.accent));

export function setStudioZone(zone: TilesetId): void {
  studioEdge.value.setHex(ZONE_PALETTES[zone].accent);
}

/** What a polished part mirrors of the bar. `normal` in view space, as for `lampStreak`. */
export function studioStreak({ bar }: HeroStudio, normal: V, rough: F): V {
  const ray = positionViewDirection.negate().reflect(normal).transformDirection(cameraWorldMatrix);
  const flat = max(length(ray.xz), 0.001);
  const aside = dot(ray.xz.div(flat), vec2(bar)).oneMinus().mul(2);
  const spread = rough.mul(rough).mul(1.4).add(BAR.wide);
  const steep = ray.y.div(flat);
  const along = smoothstep(BAR.ends[0], BAR.ends[0] + 0.3, steep).mul(
    smoothstep(BAR.ends[1] - 0.3, BAR.ends[1], steep).oneMinus(),
  );
  const polish = smoothstep(BAR.rough[0], BAR.rough[1], rough).oneMinus();
  const tint = new THREE.Color(BAR.color);
  return vec3(tint.r, tint.g, tint.b)
    .mul(exp(aside.negate().div(spread.mul(spread))).mul(along, polish, float(BAR.gain)))
    .min(vec3(BAR.most)) as unknown as V;
}
