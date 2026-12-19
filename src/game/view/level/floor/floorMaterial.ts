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
  sin,
  smoothstep,
  step,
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
import type { TilesetSpec } from '../tilesets';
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
  tileset?: TilesetSpec;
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

  // 1. Ground (modulated by active regional hex tileset).
  const ts = o.tileset;
  const baseTint = new THREE.Color(look.tint);
  if (ts) baseTint.lerp(new THREE.Color(ts.floorTint), ts.whiteMode ? 0.85 : 0.55);
  const albedo = tintedAlbedo(maps.color, uvT, baseTint, ts?.whiteMode ? 0.25 : look.contrast);
  const orm = texture(maps.orm, uvT);
  const nt = texture(maps.normal, uvT).xyz.mul(2).sub(1);
  const groundN = vec3(nt.x.mul(look.normalScale), nt.y.mul(look.normalScale), nt.z);

  const prim = new THREE.Color(ts?.primaryAccent ?? 0x00f0ff);
  const sec = new THREE.Color(ts?.secondaryAccent ?? 0xffb84d);
  const primV = vec3(prim.r, prim.g, prim.b);
  const secV = vec3(sec.r, sec.g, sec.b);

  // 2. Hexagonal paving slabs aligned 1:1 with the true 3D hex tile grid + optional dual-scale honeycomb grate (ref-18).
  const hex = hexGrid(p.sub(vec2(0.5 * HEX_W, 0.5 * HEX_ROW)), 1 / HEX_W, 0.048);
  const hexGroove = hex.edge.mul(o.flooded ? 0.25 : 0.75);
  const hexVar = hex.hash.mul(ts?.whiteMode ? 0.06 : 0.18).add(ts?.whiteMode ? 0.97 : 0.91);
  let slot: FloatNode = float(0);
  if (look.grate || ts?.floorMode === 'honeycomb_noir') {
    // Dual-scale hexagonal honeycomb perforation (ref-18.jpg).
    const micro = hexGrid(p, 5.2, 0.14);
    slot = look.grate ? float(1).sub(micro.edge).mul(0.82) : float(1).sub(micro.edge).mul(0.18);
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

  const wetDark = ts?.whiteMode ? 0.92 : look.wetDarken;
  const wetAlbedo = albedo.mul(hexVar).mul(mix(float(1), float(wetDark), max(wet, hexGroove.mul(0.85))));
  let surfaceAlbedo = wetAlbedo
    .mul(float(1).sub(slot.mul(0.88)))
    .mul(float(1).sub(hexGroove.mul(ts?.whiteMode ? 0.14 : 0.42)));

  // Regional tileset signature floor pattern (grounded in style-refs/).
  const fMode = ts?.floorMode ?? 'honeycomb_noir';
  let floorEmissive: Vec3Node = vec3(0, 0, 0);
  if (fMode === 'light_river') {
    // ref-16.jpg: pitch-black mirror hex floor crossed by flowing luminous cyan/white light rivers.
    const warp = mx_noise_float(p.mul(0.18).add(vec2(0, u.time.mul(-0.22))));
    const river = smoothstep(0.18, 0.02, sin(p.x.mul(0.55).add(warp.mul(2.8))).abs());
    const threads = smoothstep(0.32, 0.04, sin(p.x.mul(4.5).add(warp.mul(7.0))).abs());
    floorEmissive = primV.mul(river.mul(0.45).add(river.mul(threads).mul(0.55))).mul(float(1).sub(coverage));
  } else if (fMode === 'subdeck_caustic') {
    // ref-31.jpg: damp concrete with soft cellular blue-white media-wall caustics.
    const cN = mx_noise_float(p.mul(0.65).add(vec2(u.time.mul(0.08), u.time.mul(-0.06)))).abs();
    const caustic = smoothstep(0.14, 0.02, cN).mul(wet);
    floorEmissive = primV.mul(caustic).mul(0.42).mul(float(1).sub(coverage));
  } else if (fMode === 'hairline_slab') {
    // ref-07.png: pale architectural concrete veined with crisp dark branching hairline cracks.
    const crack = smoothstep(0.045, 0.008, mx_noise_float(p.mul(0.55)).abs());
    surfaceAlbedo = surfaceAlbedo.mul(float(1).sub(crack.mul(0.65)));
  } else if (fMode === 'ferrofluid_wave') {
    // ref-36.jpg: rhythmic copper-rust & silver anisotropic flow-field waves.
    const wave = sin(
      p.x
        .mul(1.8)
        .add(mx_noise_float(p.mul(0.35)).mul(3.5))
        .sub(u.time.mul(0.45)),
    )
      .mul(0.5)
      .add(0.5);
    const fine = sin(p.x.mul(14).add(p.y.mul(8)))
      .mul(0.5)
      .add(0.5);
    floorEmissive = mix(primV, secV, smoothstep(0.68, 0.92, wave))
      .mul(wave.mul(fine))
      .mul(0.34)
      .mul(float(1).sub(coverage));
  } else if (fMode === 'voronoi_web') {
    // ref-23.jpg + ref-14.jpg: matte charcoal etched with pulsing white hex/Voronoi fracture lines.
    const pulse = sin(u.time.mul(1.4).add(p.length().mul(0.25)))
      .mul(0.25)
      .add(0.75);
    floorEmissive = primV.mul(hex.edge.mul(0.62).mul(pulse)).mul(float(1).sub(coverage));
  } else if (fMode === 'white_pointcloud') {
    // ref-20.jpg: alabaster-white floor with delicate dusty magenta/ochre stippled contours.
    const ring = smoothstep(
      0.08,
      0.01,
      fract(mx_noise_float(p.mul(0.14)).mul(5.0)).min(fract(mx_noise_float(p.mul(0.14)).mul(5.0)).oneMinus()),
    );
    const dot = step(0.62, mx_noise_float(p.mul(9.5)).mul(0.5).add(0.5));
    const stippleCol = mix(primV, secV, smoothstep(0.3, 0.7, hex.hash));
    surfaceAlbedo = mix(surfaceAlbedo, stippleCol, ring.mul(dot).mul(0.7));
  } else if (fMode === 'astrolabe_rings') {
    // ref-25.jpg: obsidian slabs etched with crisp concentric white astrolabe rings & radial lines.
    const rad = p.sub(vec2(24, 24)).length();
    const ring = smoothstep(0.035, 0.008, fract(rad.mul(0.18)).min(fract(rad.mul(0.18)).oneMinus()));
    floorEmissive = primV.mul(max(ring.mul(0.65), hex.edge.mul(0.22))).mul(float(1).sub(coverage));
  } else if (fMode === 'synaptic_ridges') {
    // ref-27.jpg: glossy dark folded ridges dusted with warm gold micro-sparks.
    const spark = smoothstep(
      0.86,
      0.95,
      mx_noise_float(p.mul(4.8).add(vec2(u.time.mul(0.08), 0)))
        .mul(0.5)
        .add(0.5),
    );
    floorEmissive = mix(primV, secV, smoothstep(0.5, 0.85, hex.hash))
      .mul(spark)
      .mul(0.85)
      .mul(float(1).sub(coverage));
  } else if (fMode === 'schematic_draft') {
    // ref-28.jpg: pure-white drafting vellum inked with black/crimson/cyan CAD projection arcs.
    const rad = p.sub(vec2(20, 20)).length();
    const arc = smoothstep(0.025, 0.004, fract(rad.mul(0.22)).min(fract(rad.mul(0.22)).oneMinus()));
    const lineCol = mix(primV, secV, smoothstep(0.45, 0.55, hex.hash));
    surfaceAlbedo = mix(surfaceAlbedo, lineCol, arc.mul(0.75));
    surfaceAlbedo = surfaceAlbedo.mul(float(1).sub(hex.edge.mul(0.25)));
  } else if (fMode === 'amber_resin') {
    // ref-29.jpg: glossy espresso-black & molten honey-gold cellular dew.
    const dew = smoothstep(0.72, 0.92, mx_noise_float(p.mul(1.8)).mul(0.5).add(0.5));
    floorEmissive = mix(primV, secV, dew)
      .mul(max(dew.mul(0.45), hex.vertex.mul(0.55)))
      .mul(float(1).sub(coverage));
  } else if (fMode === 'cyanotype_mosaic') {
    // ref-33.jpg: Prussian-blue photogram hex cavities with chalk-white exposed borders.
    const edgeChalk = hex.edge.mul(mx_noise_float(p.mul(3.4)).mul(0.35).add(0.75));
    surfaceAlbedo = mix(surfaceAlbedo, primV, edgeChalk.mul(0.78));
    floorEmissive = primV.mul(edgeChalk).mul(0.18).mul(float(1).sub(coverage));
  } else if (fMode === 'triptych_mirror') {
    // ref-19.jpg + ref-35.jpg: pitch-black mirror gallery floor with subtle concentric grainy arc rings.
    const rad = p.sub(vec2(22, 22)).length();
    const arc = smoothstep(0.06, 0.015, fract(rad.mul(0.25)).min(fract(rad.mul(0.25)).oneMinus()));
    const grain = mx_noise_float(p.mul(18).add(vec2(u.time.mul(2.0), 0)))
      .mul(0.5)
      .add(0.5);
    floorEmissive = mix(primV, secV, smoothstep(0.4, 0.8, hex.hash))
      .mul(arc)
      .mul(grain)
      .mul(0.42)
      .mul(float(1).sub(coverage));
  } else {
    // Default / honeycomb_noir / mirror_bloom: subtle accent maintenance stud on ~6% of hex junctions.
    const hexPin = hex.vertex
      .mul(smoothstep(0.93, 0.96, hex.hash))
      .mul(float(1).sub(coverage))
      .mul(o.detail ? 0.55 : 0);
    floorEmissive = mix(primV, secV, smoothstep(0.95, 0.98, hex.hash)).mul(hexPin);
  }

  const color = mix(surfaceAlbedo, pc.rgb, coverage);
  const dryRough = orm.g.mul(look.roughness).add(slot.mul(0.3)).min(1);
  const emissive = paintGlow(pc.rgb, coverage).add(floorEmissive);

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
