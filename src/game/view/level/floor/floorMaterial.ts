/**
 * Clean, grounded PBR hexagonal floor material (zero noisy procedural shader slop).
 *
 * Uses scanned ambientCG PBR maps (albedo, ORM, normal) graded subtly by the active regional
 * tileset, crisp recessed hex paving seams, physical wet puddle roughness, and permanent
 * combat paint/residue decals.
 */
import {
  cameraViewMatrix,
  float,
  max,
  min,
  mix,
  mx_noise_float,
  normalize,
  positionWorld,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import { hexGrid } from '../../../../engine/fx/hex';
import type { FloatNode, Vec3Node } from '../../../../engine/fx/tsl';
import { puddleMask } from '../../../../engine/fx/wetness';
import { tintedAlbedo } from '../../../../engine/materials/surfaceTint';
import { HEX_ROW, HEX_W } from '../../../../sim/hex';
import type { PaintLayer } from '../paint/paintLayer';
import type { TilesetSpec } from '../tilesets';
import { type FloorLook, PAINT, WATER } from '../tuning';
import type { LevelUniforms } from '../uniforms';

export interface FloorMaterialOptions {
  maps: SurfaceMaps;
  look: FloorLook;
  paint: PaintLayer;
  uniforms: LevelUniforms;
  detail: boolean;
  flooded: boolean;
  tileset?: TilesetSpec;
}

const toView = (n: Vec3Node): Vec3Node => normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz);

/** Paint emission: saturated pigments glow subtly, greys and black do not. */
export function paintGlow(rgb: Vec3Node, alpha: FloatNode): Vec3Node {
  const sat = max(max(rgb.r, rgb.g), rgb.b).sub(min(min(rgb.r, rgb.g), rgb.b));
  return rgb
    .mul(alpha)
    .mul(sat.mul(0.85).add(0.04))
    .mul(PAINT.glow[1] ?? 0.65);
}

export function createFloorMaterial(o: FloorMaterialOptions): THREE.MeshStandardNodeMaterial {
  const { maps, look, paint } = o;
  const p = positionWorld.xz;
  const uvT = vec2(p.x, p.y.negate()).div(maps.tile);

  // 1. Grounded PBR albedo, ORM, and normal scan, tinted cleanly to the active regional tileset.
  const ts = o.tileset;
  const baseTint = new THREE.Color(look.tint);
  if (ts) baseTint.lerp(new THREE.Color(ts.floorTint), ts.whiteMode ? 0.85 : 0.45);
  const albedo = tintedAlbedo(maps.color, uvT, baseTint, ts?.whiteMode ? 0.28 : look.contrast);
  const orm = texture(maps.orm, uvT);
  const nt = texture(maps.normal, uvT).xyz.mul(2).sub(1);
  const groundN = vec3(nt.x.mul(look.normalScale), nt.y.mul(look.normalScale), nt.z);

  // 2. Crisp architectural hex paving seam + subtle per-slab tonal variation.
  const hex = hexGrid(p.sub(vec2(0.5 * HEX_W, 0.5 * HEX_ROW)), 1 / HEX_W, 0.036);
  const hexGroove = hex.edge.mul(o.flooded ? 0.2 : 0.62);
  const hexVar = hex.hash.mul(ts?.whiteMode ? 0.05 : 0.14).add(ts?.whiteMode ? 0.96 : 0.9);

  // 3. Restrained physical wetness puddles (darkened albedo + crisp wet specular).
  const bias = float(look.wet).add(mx_noise_float(p.mul(0.035)).mul(0.22));
  const wet = o.flooded
    ? float(0.88)
    : puddleMask(p, bias, { frequency: WATER.puddleFrequency, rim: WATER.puddleRim });

  // 4. Permanent combat paint & residue layer.
  const pc = paint.sample(p);
  const coverage = pc.a;

  const groundWorld = normalize(vec3(groundN.x, groundN.z, groundN.y.negate()));
  const flatWorld = vec3(0, 1, 0);

  const wetDark = ts?.whiteMode ? 0.92 : look.wetDarken;
  const surfaceAlbedo = albedo
    .mul(hexVar)
    .mul(mix(float(1), float(wetDark), max(wet.mul(0.75), hexGroove.mul(0.7))))
    .mul(float(1).sub(hexGroove.mul(ts?.whiteMode ? 0.12 : 0.35)));

  const color = mix(surfaceAlbedo, pc.rgb, coverage);
  const dryRough = orm.g.mul(look.roughness).min(1);
  const rough = mix(dryRough, float(look.wetRoughness), max(wet.mul(0.8), hexGroove.mul(0.45)));

  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = `floor-${look.set}${o.flooded ? '-flooded' : ''}`;
  mat.colorNode = vec4(color, 1);
  mat.roughnessNode = mix(rough, float(PAINT.roughness), coverage);
  mat.normalNode = toView(normalize(mix(groundWorld, flatWorld, max(wet.mul(0.75), coverage.mul(0.65)))));
  mat.metalnessNode = orm.b
    .mul(look.metalness)
    .mul(float(1).sub(coverage))
    .mul(float(1).sub(wet.mul(0.4)));
  mat.aoNode = orm.r;
  mat.emissiveNode = paintGlow(pc.rgb, coverage);
  return mat;
}
