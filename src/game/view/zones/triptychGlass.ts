import { abs, clamp, color, float, fract, max, mix, sin, smoothstep, uniform, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';

/** One engraved pane per monolith on the existing single draw call.
 * Thin bright boundaries keep the lift and the figures behind it readable. */
export function triptychGlass(
  time: THREE.UniformNode<'float', number>,
  progress: THREE.UniformNode<'float', number>,
  alignment: THREE.Vector3,
) {
  const mat = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    roughness: 0.48,
    metalness: 0.08,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  mat.name = 'triptych_light_wall_barrier_mat';
  const panes = uniform(alignment);
  const x = uv().x.mul(3);
  const y = uv().y;
  const aligned = x.lessThan(1).select(panes.x, x.lessThan(2).select(panes.y, panes.z));
  const across = abs(fract(x).sub(0.5));
  const up = abs(y.sub(0.5));
  const seam = smoothstep(0.479, 0.497, across);
  const rail = smoothstep(0.467, 0.495, up);
  const border = max(seam, rail);
  // One hollow diamond per panel closes around a white centre when aligned.
  const radius = across.add(up.mul(3.8 / 2.4));
  const rim = float(1).sub(smoothstep(0.009, 0.028, abs(radius.sub(0.19))));
  const centre = float(1)
    .sub(smoothstep(0.053, 0.081, radius))
    .mul(aligned);
  const line = max(rim, centre);
  const sweep = sin(y.mul(18).sub(time.mul(1.7)))
    .mul(0.5)
    .add(0.5);
  const ticks = smoothstep(0.36, 0.44, across).mul(smoothstep(0.6, 0.95, sin(y.mul(112))));
  const marks = max(line, max(border, ticks.mul(0.57)));
  const closed = clamp(float(1).sub(progress), 0, 1);
  const ink = mix(color(0xbd8af5), color(0xffedc4), aligned);
  const tint = mix(color(0x48216e), ink, marks);
  mat.colorNode = vec4(tint, 1);
  mat.emissiveNode = tint.mul(marks.mul(1.05).add(0.23).add(sweep.mul(0.18))).mul(closed);
  mat.opacityNode = marks.mul(0.52).add(0.26).add(sweep.mul(0.075)).mul(closed);
  return mat;
}
