/**
 * Grounded PBR hexagonal floor material (zero noisy procedural shader slop).
 *
 * Uses scanned Poly Haven / ambientCG PBR maps (albedo, ORM, OpenGL normal) normalised to a
 * chiaroscuro or high-key albedo per regional tileset (`TILESET_FLOOR`), crisp recessed hex
 * paving seams, physical wet puddle roughness, at most one cheap static motif (`honeycomb` or
 * `chalk_cells`), and permanent combat paint/residue decals.
 */
import {
  cameraViewMatrix,
  cos,
  float,
  max,
  min,
  mix,
  mx_noise_float,
  normalize,
  positionWorld,
  sin,
  smoothstep,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import { hexGrid } from '../../../../engine/fx/hex';
import type { FloatNode, Vec2Node, Vec3Node, Vec4Node } from '../../../../engine/fx/tsl';
import { puddleMask } from '../../../../engine/fx/wetness';
import { tintedAlbedo } from '../../../../engine/materials/surfaceTint';
import { createWetConcreteWearNode } from '../../../../engine/materials/tslTextures';
import { HEX_ROW, HEX_W } from '../../../../sim/hex';
import { Surface } from '../../../../sim/level/schema';
import type { PaintLayer } from '../paint/paintLayer';
import type { TilesetSpec } from '../tilesets';
import { type FloorLook, PAINT, WATER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import type { TilesetFloorLook } from './floorSurfaces';

export interface FloorMaterialOptions {
  maps: SurfaceMaps;
  look: FloorLook;
  paint: PaintLayer;
  uniforms: LevelUniforms;
  detail: boolean;
  flooded: boolean;
  /** Optional simulation `Surface` enum value for per-kind architectural contrast (e.g. GRATE, ASPHALT). */
  surfaceKind?: number;
  tileset?: TilesetSpec;
  /** Tileset floor surface; when given, `maps` is its set and `mean` the set's linear mean colour. */
  surface?: { look: TilesetFloorLook; mean: THREE.Color };
}

const toView = (n: Vec3Node): Vec3Node => normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz);
const lin = (hex: number) => new THREE.Color(hex);
const v3 = (c: THREE.Color) => vec3(c.r, c.g, c.b);

/** Paint emission: saturated pigments glow subtly, greys and black do not. */
export function paintGlow(rgb: Vec3Node, alpha: FloatNode): Vec3Node {
  const sat = max(max(rgb.r, rgb.g), rgb.b).sub(min(min(rgb.r, rgb.g), rgb.b));
  return rgb
    .mul(alpha)
    .mul(sat.mul(0.85).add(0.04))
    .mul(PAINT.glow[1] ?? 0.65);
}

interface Finish {
  albedo: Vec3Node;
  rough: FloatNode;
  metal: FloatNode;
}

/** Albedo and finish of the dry ground (before seams, water, and paint). */
function ground(o: FloorMaterialOptions, uvT: Vec2Node, orm: Vec4Node): Finish {
  const { maps, look } = o;
  const s = o.surface;
  if (s) {
    const t = s.look;
    const tint = lin(t.tint);
    const gain = vec3(tint.r / s.mean.r, tint.g / s.mean.g, tint.b / s.mean.b);
    const scan = texture(maps.color, uvT).rgb;
    const raw = scan.mul(gain);
    let albedo: Vec3Node = mix(v3(tint), raw, t.contrast).max(float(0));
    if (t.motif === 'chalk_cells') {
      // Cyanotype (ref-33): the scan's dark cracks print as chalk-white borders between cells.
      const meanLum = s.mean.r * 0.3 + s.mean.g * 0.59 + s.mean.b * 0.11;
      const lum = scan.dot(vec3(0.3, 0.59, 0.11)).div(meanLum);
      albedo = mix(albedo, v3(lin(t.motifColor)), float(1).sub(smoothstep(0.4, 0.7, lum)));
    }
    return {
      albedo,
      rough: orm.g.mul(t.roughness).clamp(0.04, 1),
      metal: orm.b.max(float(0.35)).mul(t.metalness),
    };
  }
  const ts = o.tileset;
  const baseTint = new THREE.Color(look.tint);
  if (ts) baseTint.lerp(new THREE.Color(ts.floorTint), ts.whiteMode ? 0.85 : 0.45);
  return {
    albedo: tintedAlbedo(maps.color, uvT, baseTint, ts?.whiteMode ? 0.28 : look.contrast),
    rough: orm.g.mul(look.roughness).clamp(0.04, 1),
    metal: orm.b.mul(look.metalness),
  };
}

export function createFloorMaterial(o: FloorMaterialOptions): THREE.MeshStandardNodeMaterial {
  const { maps, look, paint } = o;
  const ts = o.tileset;
  const white = ts?.whiteMode ?? false;
  const t = o.surface?.look;
  const p = positionWorld.xz;
  const uvT = vec2(p.x, p.y.negate()).div(maps.tile);

  // 1. Scanned PBR albedo, ORM, and normal graded to the active regional tileset.
  const orm = texture(maps.orm, uvT);
  const g = ground(o, uvT, orm);
  const nScale = t ? t.normalScale * (o.flooded ? 0.5 : 1) : look.normalScale;
  const nt = texture(maps.normal, uvT).xyz.mul(2).sub(1);
  const groundN = vec3(nt.x.mul(nScale), nt.y.mul(nScale), nt.z);

  // 2. Crisp architectural hex paving seam + subtle per-slab tonal variation & static macro grime.
  const chalk = t?.motif === 'chalk_cells';
  const hex = hexGrid(p.sub(vec2(0.5 * HEX_W, 0.5 * HEX_ROW)), 1 / HEX_W, chalk ? 0.05 : 0.036);
  const hexGroove = hex.edge.mul(o.flooded ? 0.2 : 0.62);
  const hexVar = hex.hash.mul(white ? 0.05 : 0.2).add(white ? 0.96 : 0.85);
  const grime = white ? float(1) : mx_noise_float(p.mul(0.14)).mul(0.18).add(0.91);

  // 3. Restrained physical wetness puddles (darkened albedo + crisp wet specular).
  const bias = float(look.wet + (t?.wet ?? 0)).add(mx_noise_float(p.mul(0.035)).mul(0.22));
  const wet = o.flooded
    ? float(0.88)
    : puddleMask(p, bias, { frequency: WATER.puddleFrequency, rim: WATER.puddleRim });

  // 4. Permanent combat paint & residue layer.
  const pc = paint.sample(p);
  const coverage = pc.a;

  const groundWorld = normalize(vec3(groundN.x, groundN.z, groundN.y.negate()));
  let flatWorld: Vec3Node = vec3(0, 1, 0);
  if (o.flooded) {
    // Subtle deterministic rain-swell normal perturbation on standing flooded water.
    const tSw = o.uniforms.time.mul(WATER.swellSpeed);
    const rx = sin(p.x.mul(WATER.rippleDensity * 1.6).add(tSw.mul(3.2))).mul(WATER.swellStrength * 0.45);
    const rz = cos(p.y.mul(WATER.rippleDensity * 1.4).sub(tSw.mul(2.7))).mul(WATER.swellStrength * 0.45);
    flatWorld = normalize(vec3(rx, 1, rz));
  }

  const isGrate = o.surfaceKind === Surface.GRATE;
  const isAsphalt = o.surfaceKind === Surface.ASPHALT;
  const surfaceShade = isAsphalt && !white ? float(0.86) : float(1);

  const wetDark = white ? 0.92 : look.wetDarken;
  // Drive albedo darkening ahead of specular/normal flattening so puddle rims never form a bright tan ring.
  const wetAlbedo = wet.max(1e-5).pow(0.55);
  const wetSpec = wet.max(1e-5).pow(1.3);
  let albedo: Vec3Node = g.albedo
    .mul(surfaceShade)
    .mul(hexVar)
    .mul(grime)
    .mul(mix(float(1), float(wetDark), max(wetAlbedo.mul(0.82), hexGroove.mul(0.7))));
  let rough: FloatNode = isAsphalt && !white ? g.rough.mul(1.08).clamp(0.08, 1) : g.rough;
  let metal: FloatNode = g.metal;

  if (o.detail && !white) {
    // Subtle micro-wear concrete grime & roughness variation on dark brutalist floors (WebGPU + WebGL 2 parity).
    const wear = createWetConcreteWearNode({
      position: positionWorld as unknown as Vec3Node,
      scale: 1.35,
      wetness: o.flooded ? 0.85 : 0.62,
      baseColor: t?.tint ?? ts?.floorTint ?? look.tint,
      wearColor: 0x07090c,
      grimeDensity: 0.55,
      dryRoughness: 0.86,
      wetRoughness: 0.22,
    });
    albedo = mix(albedo, wear.colorNode, o.flooded ? 0.08 : 0.11);
    rough = mix(rough, wear.roughnessNode, 0.12);
  }

  if (t) {
    // Seam: tinted ink line (dark on most floors), or chalk-white cell borders.
    if (chalk) albedo = mix(albedo, v3(lin(t.motifColor)), hex.edge.mul(0.85));
    else if (t.seam > 0) albedo = mix(albedo, v3(lin(t.seamColor)), hex.edge.mul(t.seam));
    const applyHoneycomb =
      (t.motif === 'honeycomb' && (isGrate || o.surfaceKind === undefined)) || (!white && isGrate);
    if (applyHoneycomb) {
      // Fine honeycomb grate (~6 cells per metre): dark open cells, oil-weathered steel rims (ref-18).
      const hc = hexGrid(p, 6, 0.16).edge;
      const steelWear = orm.r.mul(0.45).add(0.55);
      const grateCol = t.motif === 'honeycomb' ? t.motifColor : 0x5c626a;
      albedo = mix(albedo.mul(0.32), v3(lin(grateCol)).mul(0.52).mul(steelWear), hc);
      rough = mix(rough, orm.g.mul(0.5).add(0.26), hc);
      metal = mix(metal, float(0.78), hc);
    }
  } else {
    albedo = albedo.mul(float(1).sub(hexGroove.mul(white ? 0.12 : 0.35)));
  }

  const color = mix(albedo, pc.rgb, coverage);
  const wetRough = t?.wetRoughness ?? look.wetRoughness;
  const roughWet = mix(rough, float(wetRough), max(wetSpec.mul(0.8), hexGroove.mul(white ? 0.1 : 0.25)));

  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = `floor-${t?.set ?? look.set}${o.flooded ? '-flooded' : ''}`;
  mat.colorNode = vec4(color, 1);
  mat.roughnessNode = mix(roughWet, float(PAINT.roughness), coverage);
  mat.normalNode = toView(normalize(mix(groundWorld, flatWorld, max(wetSpec.mul(0.75), coverage.mul(0.65)))));
  mat.metalnessNode = metal.mul(float(1).sub(coverage)).mul(float(1).sub(wetSpec.mul(0.4)));
  // Guard against ORM sets packed with AO=0 when an AO source map was absent.
  mat.aoNode = orm.r.max(float(0.18));
  mat.emissiveNode = paintGlow(pc.rgb, coverage);
  return mat;
}
