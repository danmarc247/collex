/**
 * Billboard helpers for quads built in the vertex stage (rain streaks, steam puffs, light shafts).
 *
 * A "corner" is the quad-local offset of a vertex, x across and y along the quad. Spherical
 * billboards face the camera fully; cylindrical ones stay upright and only turn about y (rain).
 * Everything is in world space: meshes using these keep an identity transform.
 */
import { cameraPosition, cross, normalize, vec3 } from 'three/tsl';
import type { FloatNode, Vec2Node, Vec3Node } from './tsl';

const UP = vec3(0, 1, 0);

/** World position of a quad corner, upright and turned to the camera about the `axis` direction. */
export function axisBillboard(
  centre: Vec3Node,
  axis: Vec3Node,
  corner: Vec2Node,
  width: FloatNode,
  length: FloatNode,
): Vec3Node {
  const toCam = normalize(cameraPosition.sub(centre));
  const right = normalize(cross(axis, toCam));
  return centre.add(right.mul(corner.x.mul(width))).add(axis.mul(corner.y.mul(length)));
}

/** World position of a quad corner fully facing the camera. */
export function sphericalBillboard(centre: Vec3Node, corner: Vec2Node, size: FloatNode): Vec3Node {
  const toCam = normalize(cameraPosition.sub(centre));
  const right = normalize(cross(UP, toCam));
  const up = cross(toCam, right);
  return centre.add(right.mul(corner.x.mul(size))).add(up.mul(corner.y.mul(size)));
}
