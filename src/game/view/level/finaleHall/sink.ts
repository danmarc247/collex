/**
 * Keeps the fight in view: whatever stands between the camera and the floor lies in the ground. A
 * part sinks smoothly while the camera comes round to its outer side.
 */
import { cameraPosition, positionLocal, smoothstep, vec2, vec3 } from 'three/tsl';
import type { FloatNode, Vec2Node, Vec3Node } from '../../../../engine/fx/tsl';
import { HALL } from './layout';

const DEEP = 12;

/**
 * Position of a vertex; `out` is the horizontal direction (x, z) from the chair to the part.
 * @param early metres by which it sinks sooner than the slabs
 */
export function sunkPosition(out: Vec2Node, distance: number, early = 0): Vec3Node {
  const { x, z } = HALL.centre;
  const beyond = cameraPosition.xz.sub(vec2(x, z)).dot(out).sub(distance) as FloatNode;
  const sink = smoothstep(-6 - early, -1.5 - early, beyond).mul(DEEP);
  const y = positionLocal.y.sub(sink).max(HALL.ground - 0.2);
  return vec3(positionLocal.x, y, positionLocal.z) as Vec3Node;
}
