/** Bends the hanging parts of a body in the vertex shader, by the lag at the end of a figure's row (lag.ts). */
import {
  cross,
  float,
  floor,
  instanceIndex,
  int,
  ivec2,
  textureLoad,
  type uniformTexture,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';

/** `first`: first texel of the lag. `sway`: class and share of a corner (weights.ts). `place`: in the world. */
export function lagged(
  table: ReturnType<typeof uniformTexture>,
  first: number,
  sway: Node<'float'>,
  place: Node<'vec3'>,
): Node<'vec3'> {
  const kind = floor(float(sway).div(2));
  const share = float(sway).sub(kind.mul(2));
  const at = int(kind).mul(2).add(first);
  const shift = textureLoad(table, ivec2(at, int(instanceIndex))).xyz;
  const turn = textureLoad(table, ivec2(at.add(1), int(instanceIndex))).xyz;
  return vec3(place).add(vec3(shift).add(cross(turn, place)).mul(share)) as unknown as Node<'vec3'>;
}
