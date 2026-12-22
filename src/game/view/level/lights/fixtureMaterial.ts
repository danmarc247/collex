/**
 * Fixture material: the kit material plus per-instance light colour and flicker level.
 *
 * Instanced attributes (one value per level light drawn by the mesh):
 *  - aTint (vec3, linear): the light's colour.
 *  - aLevel (float): flickerLevel() of that light this frame, written by the fixtures view.
 * FX.LAMP parts glow in aTint * aLevel; FX.FLAME parts are cut out by rising noise.
 */
import {
  attribute,
  bool,
  float,
  mix,
  mx_noise_float,
  positionWorld,
  smoothstep,
  step,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { FloatNode } from '../../../../engine/fx/tsl';
import { glowsLikeALamp } from '../../../../engine/glow';
import { FX } from '../kit/partKit';
import { GLOW } from '../tuning';
import type { LevelUniforms } from '../uniforms';

const is = (id: FloatNode, n: number): FloatNode => step(id.sub(n).abs(), float(0.5));

export function createFixtureMaterial(u: LevelUniforms): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'fixtures';
  mat.side = THREE.DoubleSide;
  const base = attribute('color', 'vec3');
  const surf = attribute('aSurf', 'vec4');
  const tint = attribute('aTint', 'vec3');
  const level = attribute('aLevel', 'float');
  const isLamp = is(surf.w, FX.LAMP);
  const isFlame = is(surf.w, FX.FLAME);

  // Flame tongues: rising noise, fading with height and toward the card edges.
  const p = positionWorld;
  const n = mx_noise_float(vec3(p.x.mul(5), p.y.mul(3.2).sub(u.time.mul(3.4)), p.z.mul(5)))
    .mul(0.5)
    .add(0.5);
  const h = smoothstep(1.62, 0.82, p.y);
  const edge = smoothstep(0.27, 0.04, uv().x.abs());
  const flame = n.mul(h).mul(edge).mul(1.6);
  mat.maskNode = bool(isFlame.lessThan(0.5)).or(flame.greaterThan(0.35));
  mat.maskShadowNode = bool(isFlame.lessThan(0.5));

  const glowColor = mix(base, tint, isLamp);
  const glowLevel = mix(float(1), level, isLamp.add(isFlame).min(1));
  const flameHeat = mix(float(1), flame.mul(1.4), isFlame);
  mat.colorNode = vec4(mix(base, base.mul(0.2), isLamp), 1);
  mat.roughnessNode = surf.y;
  mat.metalnessNode = surf.z;
  mat.emissiveNode = glowColor.mul(surf.x).mul(glowLevel).mul(flameHeat).mul(GLOW.fixtureEmissive);
  glowsLikeALamp(mat);
  return mat;
}
