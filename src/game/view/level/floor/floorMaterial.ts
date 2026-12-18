/**
 * Floor material: anti-tiled scanned ground + procedural wear + decals + water + paint.
 *
 * Layers, bottom to top:
 *  1. Ground: the surface's scan sampled twice (rotated, offset) and height-blended by noise so
 *     no tile grid shows; on detailed tiers a second scan (setB) is blended in organic patches
 *     and rectangular repairs. Strong normals, exaggerated scan contrast, macro brightness noise.
 *  2. Wear: grime toward walls and under props (wall field), a crack network, grate slots.
 *  3. Decals (decal map + atlas): painted lines, hazard stripes, stencils, tape marks, drains,
 *     oil, cracks, scorch. Paint is a little smoother than concrete; oil is glossy.
 *  4. Water: puddles in noise-defined low spots, extra water along wall bases and around
 *     drains, wet trails flowing across dry ground. Water darkens the albedo, goes near-mirror,
 *     flattens the ground normal and carries rain ripples. On detailed tiers it is a clearcoat
 *     over the untouched ground (double-layer wet look) and oil gets a thin-film sheen.
 *  5. Paint splats: thick glossy pigment with darker rims and relief, glowing faintly.
 */
import {
  cameraPosition,
  cameraViewMatrix,
  float,
  fract,
  max,
  min,
  mix,
  normalize,
  positionWorld,
  pow,
  smoothstep,
  step,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import { hash12 } from '../../../../engine/fx/hash';
import { sampleNoise } from '../../../../engine/fx/noiseTexture';
import { rainRipples } from '../../../../engine/fx/ripples';
import type { FloatNode, Vec3Node } from '../../../../engine/fx/tsl';
import { puddleNoise } from '../../../../engine/fx/wetness';
import { antiTiledScan } from '../../../../engine/materials/antiTile';
import { parallaxUv } from '../../../../engine/materials/parallax';
import { normaliseAlbedo } from '../../../../engine/materials/surfaceTint';
import type { PaintLayer } from '../paint/paintLayer';
import { type FloorLook, GROUND, KEY_LIGHT, PAINT, WATER, WEATHER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { sampleDecals } from './decalSampler';
import { sampleField } from './fieldMap';

export interface FloorMaterialOptions {
  maps: SurfaceMaps;
  /** Second scan for patches (detailed tiers only), or null. */
  mapsB: SurfaceMaps | null;
  look: FloorLook;
  paint: PaintLayer;
  uniforms: LevelUniforms;
  /** Physical clearcoat water, anti-tiling, second set, paint relief (mid and high tiers). */
  detail: boolean;
  flooded: boolean;
  field: THREE.DataTexture;
  decals: THREE.DataTexture;
  atlas: THREE.Texture;
  level: { w: number; h: number };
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

/** Tangent-space normal (x along +x, y along -z) to world space. */
const tsToWorld = (n: Vec3Node): Vec3Node => normalize(vec3(n.x, n.z, n.y.negate()));

export function createFloorMaterial(o: FloorMaterialOptions): THREE.MeshStandardNodeMaterial {
  const { maps, look, paint, uniforms: u } = o;
  const p = positionWorld.xz;
  let uvT = vec2(p.x, p.y.negate()).div(maps.tile);
  let cavity: FloatNode = float(1);
  if (o.detail && maps.height) {
    // Parallax: tangent frame is u = +x, v = -z; view vector from the surface to the camera.
    const V = normalize(cameraPosition.sub(positionWorld));
    const par = parallaxUv(maps.height, uvT, vec2(V.x, V.z.negate()).div(V.y.max(0.35)), GROUND.parallax);
    uvT = par.uv;
    cavity = mix(float(GROUND.cavity), float(1), smoothstep(0.15, 0.7, par.height));
  }

  // 1. Ground.
  const a = antiTiledScan(maps, uvT, { breakup: true, salt: look.normalScale });
  let albedo: Vec3Node = normaliseAlbedo(a.color, maps.color, new THREE.Color(look.tint), look.contrast);
  let orm: Vec3Node = a.orm;
  let nTS: Vec3Node = a.normal;
  if (o.detail && o.mapsB && look.blendB > 0) {
    const mb = o.mapsB;
    const uvB = vec2(p.x, p.y.negate()).div(mb.tile).add(vec2(0.13, 0.41));
    const b = antiTiledScan(mb, uvB, { breakup: false });
    const albB = normaliseAlbedo(b.color, mb.color, new THREE.Color(look.tintB), look.contrast);
    // Organic patches plus rectangular repairs on a 1.5 m grid.
    const organic = smoothstep(0.7 - look.blendB * 0.5, 0.76 - look.blendB * 0.5, sampleNoise(p.div(19)).g);
    const g = p.div(1.5);
    const cell = g.floor();
    const f = fract(g);
    const repair = step(hash12(cell.add(7.7)), float(look.blendB * 0.45))
      .mul(step(0.08, f.x))
      .mul(step(f.x, 0.92))
      .mul(step(0.1, f.y))
      .mul(step(f.y, 0.9));
    const wB = max(organic, repair);
    albedo = mix(albedo, albB, wB);
    orm = mix(orm, b.orm, wB);
    nTS = mix(nTS, b.normal, wB);
  }
  const n1 = sampleNoise(p.div(GROUND.macroScale));
  const n2 = sampleNoise(p.div(GROUND.macroScale * 0.27).add(0.5));
  const macro = n1.r
    .mul(0.7)
    .add(n2.g.mul(0.3))
    .sub(0.5)
    .mul(GROUND.macro * 2)
    .add(1);
  albedo = albedo.mul(macro).mul(cavity);
  // Rain makes all ground damp: darker and glossier, broken up by the macro noise.
  const damp = float(look.damp).mul(n1.g.mul(0.8).add(0.6)).min(1);

  // 2. Wear.
  const field = sampleField(o.field, o.level, p);
  const wallDist = field.r; // 0 at a wall .. 1 at FIELD.wallRange
  const grime = smoothstep(GROUND.grimeWidth / 2.5, 0, wallDist)
    .mul(n2.r.mul(0.6).add(0.6))
    .min(1);
  const contact = field.b.mul(GROUND.contact);
  const crackMask = smoothstep(0.52, 0.62, n1.g);
  const crack = sampleNoise(p.div(GROUND.crackScale)).b.mul(crackMask).mul(GROUND.crack);
  let slot: FloatNode = float(0);
  if (look.grate) {
    const gx = fract(p.x.mul(3.2));
    slot = smoothstep(0.14, 0.08, gx.sub(0.5).abs().sub(0.32).abs()).mul(0.9);
  }
  albedo = albedo
    .mul(float(1).sub(grime.mul(GROUND.grime)))
    .mul(float(1).sub(contact))
    .mul(float(1).sub(crack));

  // 3. Decals.
  const d = sampleDecals(o.decals, o.atlas, o.level, p);
  albedo = mix(albedo, d.color.mul(0.55).mul(macro), d.paint.mul(0.92));
  albedo = albedo.mul(float(1).sub(d.dark.mul(0.82)));

  // 4. Water.
  const bias = float(look.wet)
    .add(smoothstep(0.14, 0, wallDist).mul(GROUND.gutter))
    .add(field.g.mul(GROUND.drainWet))
    .add(crack.mul(0.5))
    .add(d.gloss.mul(0.6));
  const pn = puddleNoise(p, { frequency: WATER.puddleFrequency, rim: WATER.puddleRim }).add(bias);
  const wet = o.flooded ? float(1) : smoothstep(0.18, 0.18 + WATER.puddleRim, pn).mul(float(1).sub(slot));
  // Wet trails: thin streaks of running water along the wind, near puddles.
  const wind = new THREE.Vector2(WEATHER.wind.x, WEATHER.wind.z).normalize();
  const along = p.x.mul(wind.x).add(p.y.mul(wind.y));
  const across = p.x.mul(-wind.y).add(p.y.mul(wind.x));
  const trailN = sampleNoise(vec2(along.mul(0.045).sub(u.time.mul(0.012)), across.mul(0.55))).r;
  const trail = smoothstep(0.6, 0.72, trailN)
    .mul(smoothstep(-0.35, 0.15, pn))
    .mul(wet.oneMinus())
    .mul(GROUND.trail);
  const water = max(wet, trail);
  const rip = rainRipples(p, u.time, {
    density: WATER.rippleDensity,
    speed: WATER.rippleSpeed,
    strength: WATER.rippleStrength,
  });
  let swell: Vec3Node = vec3(0, 0, 0);
  if (o.flooded) {
    const q = p.mul(WATER.swellFrequency * 0.15).add(vec2(u.time.mul(WATER.swellSpeed * 0.05), 0));
    const sw = sampleNoise(q);
    swell = vec3(sw.r.sub(0.5), 0, sw.g.sub(0.5)).mul(WATER.swellStrength * 2);
  }

  // 5. Paint splats. The canvas holds soft coverage; the shader cuts it at a noisy threshold
  // so the outline is lobed and sharp (thick paint) at any texture resolution, darkens the
  // pooled rim, domes the inside and tilts the normal along the thickness gradient.
  const pc = paint.sample(p);
  const raw = pc.a;
  const edgeN = sampleNoise(p.div(PAINT.edgeScale))
    .r.mul(0.7)
    .add(sampleNoise(p.div(PAINT.edgeScale * 0.31)).a.mul(0.3));
  const thr = float(PAINT.threshold).add(edgeN.sub(0.5).mul(PAINT.edgeNoise));
  const coverage = smoothstep(thr.sub(PAINT.edgeSoft), thr.add(PAINT.edgeSoft), raw);
  const inner = smoothstep(thr.add(0.02), thr.add(0.4), raw);
  const rim = coverage.mul(float(1).sub(inner));
  const grain = sampleNoise(p.mul(PAINT.grainScale)).a;
  const pigment = pc.rgb
    .mul(PAINT.pigment)
    .mul(float(1).sub(rim.mul(PAINT.rimDarken)))
    .mul(grain.mul(0.16).add(0.92))
    .mul(inner.mul(PAINT.domeLift).add(1));
  let paintTilt: Vec3Node = vec3(0, 0, 0);
  if (o.detail) {
    const e = 0.6 / paint.ppm;
    const ax = paint.sample(p.add(vec2(e, 0))).a;
    const az = paint.sample(p.add(vec2(0, e))).a;
    // Steeper at the rim (the edge of a thick film), gentle dome inside, fine grain on top.
    const slope = rim.mul(PAINT.rimRelief).add(1);
    paintTilt = vec3(raw.sub(ax), 0, raw.sub(az))
      .mul(PAINT.relief)
      .mul(slope)
      .add(vec3(grain.sub(0.5), 0, edgeN.sub(0.5)).mul(PAINT.grainRelief));
  }

  // Compose.
  const nScaled = vec3(nTS.x.mul(look.normalScale), nTS.y.mul(look.normalScale), nTS.z);
  const groundWorld = tsToWorld(nScaled);
  const flatWorld = vec3(0, 1, 0);
  const waterWorld = normalize(flatWorld.add(vec3(rip.x, 0, rip.y)).add(swell));
  const paintWorld = normalize(flatWorld.add(paintTilt));

  const wetAlbedo = albedo.mul(mix(float(1), float(look.wetDarken), max(water, damp.mul(0.35))));
  const slotAlbedo = wetAlbedo.mul(float(1).sub(slot.mul(0.92)));
  const color = mix(slotAlbedo, pigment, coverage);
  const decalRough = mix(float(1), float(0.75), d.paint).mul(mix(float(1), float(0.2), d.gloss));
  const dryRough = orm.g
    .mul(look.roughness)
    .mul(decalRough)
    .add(slot.mul(0.3))
    .add(grime.mul(0.08))
    .clamp(0.04, 1);
  const dampRough = mix(dryRough, float(GROUND.dampRoughness), damp);
  // Wet specular glint: Blinn highlight of the key light on the domed, tilted film. Painted in
  // as emission so it also shows on tiers without clearcoat and survives the dim key.
  const keyDir = new THREE.Vector3(KEY_LIGHT.from.x, KEY_LIGHT.from.y, KEY_LIGHT.from.z).normalize();
  const viewDir = normalize(cameraPosition.sub(positionWorld));
  const half = normalize(viewDir.add(vec3(keyDir.x, keyDir.y, keyDir.z)));
  const spec = pow(paintWorld.dot(half).max(0), float(PAINT.glintPower))
    .mul(coverage)
    .mul(o.detail ? 1 : 0);
  const glint = vec3(1, 0.86, 0.7).mul(spec).mul(PAINT.glint);
  const emissive = paintGlow(pc.rgb, coverage.mul(inner.mul(0.7).add(0.3))).add(glint);
  const oil = d.gloss.mul(d.dark).min(1);

  let mat: THREE.MeshStandardNodeMaterial;
  if (o.detail) {
    const phys = new THREE.MeshPhysicalNodeMaterial();
    phys.roughnessNode = mix(dampRough, float(PAINT.roughness), coverage);
    phys.normalNode = toView(normalize(mix(groundWorld, paintWorld, coverage.mul(0.85))));
    phys.clearcoatNode = max(water, coverage);
    phys.clearcoatRoughnessNode = mix(float(look.wetRoughness), float(PAINT.coatRoughness), coverage);
    phys.clearcoatNormalNode = toView(
      normalize(mix(mix(groundWorld, waterWorld, wet), paintWorld, coverage)),
    );
    phys.iridescenceNode = oil.mul(GROUND.oilSheen).mul(water.mul(0.6).add(0.4));
    phys.iridescenceIORNode = float(1.45);
    mat = phys;
  } else {
    mat = new THREE.MeshStandardNodeMaterial();
    const rough = mix(dampRough, float(look.wetRoughness), water);
    mat.roughnessNode = mix(rough, float(PAINT.roughness), coverage);
    const n = normalize(mix(groundWorld, waterWorld, wet.mul(0.9)));
    mat.normalNode = toView(normalize(mix(n, flatWorld, coverage.mul(0.6))));
  }
  mat.name = `floor-${look.set}${o.flooded ? '-flooded' : ''}`;
  mat.colorNode = vec4(color, 1);
  mat.metalnessNode = orm.b
    .mul(look.metalness)
    .mul(float(1).sub(coverage))
    .mul(float(1).sub(water.mul(0.5)));
  mat.aoNode = orm.r.mul(float(1).sub(grime.mul(0.3)));
  mat.emissiveNode = emissive;
  return mat;
}
