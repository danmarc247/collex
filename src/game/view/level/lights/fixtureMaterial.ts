/**
 * Fixture materials:
 *  - `createFixtureMaterial(u)`: opaque PBR + per-instance lamp glow (`tube`, `sign`, `flood`,
 *    `crt`, `sodium`, `emergency`). No `maskNode` (fragment `discard`) and no 3D flame noise, so
 *    all non-barrel fixtures keep hardware Early-Z.
 *  - `createBarrelFireMaterial(u)`: dedicated alpha-cut flame shader for `barrel_fire` instances
 *    only (`FX.FLAME` rising noise tongues with `maskNode` + `maskShadowNode`).
 *
 * Instanced attributes (one value per level light drawn by the mesh):
 *  - aTint (vec3, linear): the light's colour.
 *  - aLevel (float): flickerLevel() of that light this frame, written by the fixtures view.
 */
import {
  attribute,
  bool,
  float,
  mix,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionViewDirection,
  positionWorld,
  sin,
  smoothstep,
  step,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { FloatNode, Vec3Node } from '../../../../engine/fx';
import { glowsLikeALamp } from '../../../../engine/glow';
import type { ZonePalette } from '../harmony/zonePalettes';
import { zoneWear } from '../harmony/zoneWear';
import { FX } from '../kit/partKit';
import { metalBounce } from '../props/fieldSurface';
import { GLOW } from '../tuning';
import type { LevelUniforms } from '../uniforms';

const is = (id: FloatNode, n: number): FloatNode => step(id.sub(n).abs(), float(0.5));

const fixtureUniforms = new WeakMap<THREE.Material, LevelUniforms>();

/** Returns the `LevelUniforms` bound to a material created by `createFixtureMaterial`. */
export function getFixtureUniforms(material: THREE.Material): LevelUniforms | undefined {
  return fixtureUniforms.get(material);
}

/**
 * Light of a lamp in its hue: the core that faces the viewer is bright and pale, the rim keeps the full hue, and
 * the glass has bands like a row of tubes. So a lamp never becomes one flat white area.
 */
function tubeGlow(tint: Node<'vec3'>): Node<'vec3'> {
  const facing = normalView.dot(positionViewDirection).abs();
  const core = smoothstep(0.4, 0.95, facing).pow(1.4);
  const p = positionGeometry;
  const uneven = sin(p.x.add(p.y).add(p.z).mul(48)).mul(0.17).add(0.83);
  const hot = mix(tint, vec3(1, 1, 1), 0.42);
  return mix(tint.mul(0.45), hot, core.mul(uneven)) as Node<'vec3'>;
}

/**
 * Opaque Early-Z material shared by `tube`, `sign`, `flood`, `crt`, `sodium`, and `emergency`.
 * With a palette the housing wears like the furniture of its Zone, and the glass stays clean.
 */
export function createFixtureMaterial(
  u: LevelUniforms,
  palette?: ZonePalette,
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'fixtures';
  mat.side = THREE.DoubleSide;
  const base = attribute('color', 'vec3');
  const surf = attribute('aSurf', 'vec4');
  const tint = attribute('aTint', 'vec3');
  const level = attribute('aLevel', 'float');
  const isLamp = is(surf.w, FX.LAMP);

  const glowColor = mix(base, tubeGlow(tint), isLamp);
  const glowLevel = mix(float(1), level, isLamp);
  const housing = palette ? zoneWear(mat, 1.13, 0.74, palette)(base as unknown as Vec3Node) : base;
  mat.colorNode = vec4(mix(housing, base.mul(0.2), isLamp), 1);
  mat.roughnessNode = surf.y;
  mat.metalnessNode = surf.z;
  const glow = glowColor.mul(surf.x).mul(glowLevel).mul(GLOW.fixtureEmissive);
  mat.emissiveNode = palette ? glow.add(metalBounce().mul(surf.z).mul(isLamp.oneMinus())) : glow;
  glowsLikeALamp(mat);
  fixtureUniforms.set(mat, u);
  return mat;
}

/** Alpha-cut flame material used exclusively by `barrel_fire` fixtures (`FX.FLAME` cards). */
export function createBarrelFireMaterial(u: LevelUniforms): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = 'fixture-barrel-fire';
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
  const h = smoothstep(0.82, 1.62, p.y).oneMinus();
  const edge = smoothstep(0.04, 0.27, uv().x.abs()).oneMinus();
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
