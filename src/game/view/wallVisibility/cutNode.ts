/** Shader side of `cutRule.ts`: sinks the wall columns between the player and the camera. */
import {
  attribute,
  cameraPosition,
  float,
  length,
  max,
  mix,
  positionLocal,
  smoothstep,
  vec3,
} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { FloatNode } from '../../../engine/fx/tsl';
import type { LevelUniforms } from '../level/uniforms';
import { CUT } from './cutRule';

/** 0 full height .. 1 cut, the same for every vertex of a column. Needs the attribute `aCell`. */
export function cutWeightNode(u: LevelUniforms, wallTop: number): FloatNode {
  const cell = attribute('aCell', 'vec2');
  const toCamera = cameraPosition.xz.sub(u.focus.xz);
  const flat = max(length(toCamera), 0.01);
  const dir = toCamera.div(flat);
  const d = cell.sub(u.focus.xz);
  const along = d.dot(dir);
  const across = d.x.mul(dir.y).sub(d.y.mul(dir.x)).abs();
  const far = flat.div(max(cameraPosition.y, 0.01)).mul(wallTop).add(CUT.reach);
  return smoothstep(CUT.back, CUT.near, along)
    .mul(float(1).sub(smoothstep(far, far.add(CUT.fadeAlong), along)))
    .mul(float(1).sub(smoothstep(CUT.side, CUT.side + CUT.fadeSide, across))) as FloatNode;
}

/** Moves the vertices; the shadow keeps the full wall, so the light does not change on the way past. */
export function applyWallCut(mat: THREE.NodeMaterial, weight: FloatNode): void {
  const y = mix(positionLocal.y, positionLocal.y.min(CUT.edge), weight);
  mat.positionNode = vec3(positionLocal.x, y, positionLocal.z);
  mat.castShadowPositionNode = positionLocal;
}
