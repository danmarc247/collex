/**
 * Ground haze: three stacked horizontal sheets of drifting fog around the focus (a cheap height
 * fog that thickens toward the floor and visibly moves). Additive and very faint; the scene fog
 * handles distance, this handles the low-lying wet air. Mid and high tiers. One draw call.
 */
import { attribute, length, mx_noise_float, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { createAdditiveMaterial } from '../../../../engine/materials/additive';
import { cornerAttr, QuadBatch, quadMesh } from '../kit/quadBatch';
import { WEATHER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import type { AirPart } from './shafts';

const LAYERS = [0.25, 0.7, 1.3];
const SIZE = 46;

export function createHaze(u: LevelUniforms): AirPart {
  const batch = new QuadBatch(LAYERS.length, [{ name: 'aLayer', size: 2 }]);
  LAYERS.forEach((y, i) => {
    batch.set('aLayer', i, y, i);
  });
  const l = attribute('aLayer', 'vec2');
  const corner = cornerAttr();
  const mat = createAdditiveMaterial('ground-haze');
  mat.positionNode = vec3(u.focus.x.add(corner.x.mul(SIZE)), l.x, u.focus.z.add(corner.y.sub(0.5).mul(SIZE)));
  const p = positionWorld.xz;
  const t = u.airTime;
  const n1 = mx_noise_float(
    vec3(p.x.mul(0.12).add(t.mul(0.05)), l.y.mul(3.1), p.y.mul(0.12).sub(t.mul(0.03))),
  );
  const n2 = mx_noise_float(vec3(p.x.mul(0.31).sub(t.mul(0.08)), l.y.mul(7.7), p.y.mul(0.31)));
  const density = n1.mul(0.6).add(n2.mul(0.4)).mul(0.5).add(0.5).pow(2);
  const r = length(vec2(corner.x, corner.y.sub(0.5)).mul(2));
  const edge = smoothstep(1.0, 0.45, r);
  const fall = l.x.mul(-1.1).exp();
  const c = new THREE.Color(WEATHER.mistColor);
  mat.colorNode = vec3(c.r, c.g, c.b).mul(density).mul(edge).mul(fall).mul(WEATHER.mistGain);
  const mesh = quadMesh(batch, mat, 'ground-haze');
  mesh.renderOrder = 4;
  return {
    mesh,
    update() {},
    dispose() {
      batch.dispose();
      mat.dispose();
    },
  };
}
