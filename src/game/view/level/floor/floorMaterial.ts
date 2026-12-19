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
import { hexGrid } from '../../../../engine/fx/hex';
import { rainRipples } from '../../../../engine/fx/ripples';
import type { FloatNode, Vec3Node } from '../../../../engine/fx/tsl';
import { puddleMask } from '../../../../engine/fx/wetness';
import { tintedAlbedo } from '../../../../engine/materials/surfaceTint';
import { HEX_ROW, HEX_W } from '../../../../sim/hex';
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

  // 2. Hexagonal Syd Mead paving slabs aligned 1:1 with the true 3D hex tile grid + optional grate slots.
  const hex = hexGrid(p.sub(vec2(0.5 * HEX_W, 0.5 * HEX_ROW)), 1 / HEX_W, 0.048);
  const hexGroove = hex.edge.mul(o.flooded ? 0.25 : 0.75);
  const hexVar = hex.hash.mul(0.18).add(0.91);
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

  const wetAlbedo = albedo
    .mul(hexVar)
    .mul(mix(float(1), float(look.wetDarken), max(wet, hexGroove.mul(0.85))));
  const slotAlbedo = wetAlbedo.mul(float(1).sub(slot.mul(0.92))).mul(float(1).sub(hexGroove.mul(0.42)));
  const color = mix(slotAlbedo, pc.rgb, coverage);
  const dryRough = orm.g.mul(look.roughness).add(slot.mul(0.3)).min(1);
  // Subtle sodium/cyan recessed maintenance stud on ~6% of hex junctions.
  const hexPin = hex.vertex
    .mul(smoothstep(0.93, 0.96, hex.hash))
    .mul(float(1).sub(coverage))
    .mul(o.detail ? 0.55 : 0);
  const pinCol = mix(vec3(0.0, 0.94, 1.0), vec3(1.0, 0.72, 0.3), smoothstep(0.95, 0.98, hex.hash));
  const emissive = paintGlow(pc.rgb, coverage).add(pinCol.mul(hexPin));

  // Use single-BRDF MeshStandardNodeMaterial across tiers for sharp wet speculars at half the fragment cost.
  const mat = new THREE.MeshStandardNodeMaterial();
  const rough = mix(dryRough, float(look.wetRoughness), max(wet, hexGroove.mul(0.65)));
  mat.roughnessNode = mix(rough, float(PAINT.roughness), coverage);
  const n = normalize(mix(groundWorld, waterWorld, wet.mul(o.detail ? 0.95 : 0.85)));
  mat.normalNode = toView(normalize(mix(n, flatWorld, coverage.mul(0.65))));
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
