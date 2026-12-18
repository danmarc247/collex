/**
 * Floor material: scanned PBR ground + standing water + rain ripples + permanent paint.
 *
 * Layers, bottom to top:
 *  1. Ground: tinted colour map, ORM, normal map, all in world-space UVs (uv = (x, -z) / tile).
 *  2. Grate slots (metal floors only): procedural dark drainage gaps.
 *  3. Water: puddle mask from low-frequency noise biased per surface; inside puddles the albedo
 *     darkens, the normal flattens and rain-ripple rings tilt it. Flooded floors are one sheet
 *     with a slow swell. On detailed tiers the water is a clearcoat over the untouched ground
 *     (true double-layer wet look); on the low tier it is folded into roughness.
 *  4. Paint: the level paint texture replaces the albedo by coverage, is glossy and glows
 *     faintly (bioluminescent pigments; foam and void do not glow).
 */
import {
  cameraViewMatrix,
  float,
  fract,
  max,
  min,
  mix,
  mx_noise_float,
  normalize,
  positionWorld,
  smoothstep,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import { rainRipples } from '../../../../engine/fx/ripples';
import type { FloatNode, Vec3Node } from '../../../../engine/fx/tsl';
import { puddleMask } from '../../../../engine/fx/wetness';
import { tintedAlbedo } from '../../../../engine/materials/surfaceTint';
import type { PaintLayer } from '../paint/paintLayer';
import { type FloorLook, PAINT, WATER } from '../tuning';
import type { LevelUniforms } from '../uniforms';

export interface FloorMaterialOptions {
  maps: SurfaceMaps;
  look: FloorLook;
  paint: PaintLayer;
  uniforms: LevelUniforms;
  /** Physical clearcoat water and the second ripple detail (mid and high tiers). */
  detail: boolean;
  flooded: boolean;
}

/** World-space normal to view space (floor meshes have an identity transform). */
const toView = (n: Vec3Node): Vec3Node => normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz);

/** Paint emission: saturated pigments glow, greys and black barely do. */
export function paintGlow(rgb: Vec3Node, alpha: FloatNode): Vec3Node {
  const sat = max(max(rgb.r, rgb.g), rgb.b).sub(min(min(rgb.r, rgb.g), rgb.b));
  return rgb
    .mul(alpha)
    .mul(sat.mul(1.25).add(0.05))
    .mul(PAINT.glow[1] ?? 1);
}

export function createFloorMaterial(o: FloorMaterialOptions): THREE.MeshStandardNodeMaterial {
  const { maps, look, paint, uniforms: u } = o;
  const p = positionWorld.xz;
  const uvT = vec2(p.x, p.y.negate()).div(maps.tile);

  // 1. Ground.
  const tint = new THREE.Color(look.tint);
  const albedo = tintedAlbedo(maps.color, uvT, tint, look.contrast);
  const orm = texture(maps.orm, uvT);
  const nt = texture(maps.normal, uvT).xyz.mul(2).sub(1);
  const groundN = vec3(nt.x.mul(look.normalScale), nt.y.mul(look.normalScale), nt.z);

  // 2. Grate slots.
  let slot: FloatNode = float(0);
  if (look.grate) {
    const g = fract(p.x.mul(3.2));
    slot = smoothstep(0.14, 0.08, g.sub(0.5).abs().sub(0.32).abs()).mul(0.9);
  }

  // 3. Water.
  const bias = float(look.wet).add(mx_noise_float(p.mul(0.031)).mul(0.25));
  const wet = o.flooded
    ? float(1)
    : puddleMask(p, bias, { frequency: WATER.puddleFrequency, rim: WATER.puddleRim }).mul(float(1).sub(slot));
  const rip = rainRipples(p, u.time, {
    density: WATER.rippleDensity,
    speed: WATER.rippleSpeed,
    strength: WATER.rippleStrength,
  });
  let swell: Vec3Node = vec3(0, 0, 0);
  if (o.flooded) {
    const q = p.mul(WATER.swellFrequency);
    const t = u.time.mul(WATER.swellSpeed);
    const sx = mx_noise_float(vec3(q.x, q.y, t));
    const sz = mx_noise_float(vec3(q.x.add(19.7), q.y.sub(4.1), t));
    swell = vec3(sx, 0, sz).mul(WATER.swellStrength);
  }

  // 4. Paint.
  const pc = paint.sample(p);
  const coverage = pc.a;

  // Ground normal in world space: tangent +x, bitangent -z, normal +y.
  const groundWorld = normalize(vec3(groundN.x, groundN.z, groundN.y.negate()));
  const flatWorld = vec3(0, 1, 0);
  const waterWorld = normalize(flatWorld.add(vec3(rip.x, 0, rip.y)).add(swell));

  const wetAlbedo = albedo.mul(mix(float(1), float(look.wetDarken), wet));
  const slotAlbedo = wetAlbedo.mul(float(1).sub(slot.mul(0.92)));
  const color = mix(slotAlbedo, pc.rgb, coverage);
  const dryRough = orm.g.mul(look.roughness).add(slot.mul(0.3)).min(1);
  const emissive = paintGlow(pc.rgb, coverage);

  let mat: THREE.MeshStandardNodeMaterial;
  if (o.detail) {
    const phys = new THREE.MeshPhysicalNodeMaterial();
    phys.roughnessNode = mix(dryRough, float(PAINT.roughness), coverage);
    phys.normalNode = toView(normalize(mix(groundWorld, flatWorld, coverage.mul(0.7))));
    phys.clearcoatNode = max(wet, coverage.mul(0.6));
    phys.clearcoatRoughnessNode = mix(float(look.wetRoughness), float(0.12), coverage);
    phys.clearcoatNormalNode = toView(normalize(mix(groundWorld, waterWorld, wet)));
    mat = phys;
  } else {
    mat = new THREE.MeshStandardNodeMaterial();
    const rough = mix(dryRough, float(look.wetRoughness), wet);
    mat.roughnessNode = mix(rough, float(PAINT.roughness), coverage);
    const n = normalize(mix(groundWorld, waterWorld, wet.mul(0.9)));
    mat.normalNode = toView(normalize(mix(n, flatWorld, coverage.mul(0.6))));
  }
  mat.name = `floor-${look.set}${o.flooded ? '-flooded' : ''}`;
  mat.colorNode = vec4(color, 1);
  mat.metalnessNode = orm.b
    .mul(look.metalness)
    .mul(float(1).sub(coverage))
    .mul(float(1).sub(wet.mul(0.5)));
  mat.aoNode = orm.r;
  mat.emissiveNode = emissive;
  return mat;
}
