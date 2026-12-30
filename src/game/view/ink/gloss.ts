/**
 * What makes a polished part look polished: the mirror light that the lamps and the surroundings throw at
 * it anyway counts for more there. No reflection pass and no light that is not in the room.
 */
import { metalness, mix, property, roughness, smoothstep } from 'three/tsl';
import type { Node } from 'three/webgpu';

export const GLOSS = {
  /** Extra mirror light on a polished surface, as a multiple: on paint and glaze, and on metal. */
  paint: 1.6,
  metal: 2.4,
  /** Full up to the first roughness, none from the second on. */
  from: 0.26,
  to: 0.44,
} as const;

/** Lamps and surroundings mirrored by the surface; the standard lighting leaves the sum here. */
const mirrored = property('vec3', 'totalSpecular');

/** Light to add to a lit surface. */
export function gloss(): Node<'vec3'> {
  const polished = smoothstep(GLOSS.from, GLOSS.to, roughness).oneMinus();
  return mirrored.mul(polished).mul(mix(GLOSS.paint, GLOSS.metal, metalness)) as unknown as Node<'vec3'>;
}
