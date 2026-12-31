/**
 * Grounded PBR hexagonal floor material (zero noisy procedural shader slop).
 *
 * Uses scanned Poly Haven / ambientCG PBR maps (albedo, ORM, OpenGL normal) normalised to a
 * chiaroscuro or high-key albedo per regional tileset (`TILESET_FLOOR`), crisp recessed hex
 * paving seams, wear per tileset (`floorWear.ts`), physical wet puddle roughness, at most one cheap static motif (`honeycomb` or
 * `chalk_cells`), and permanent combat paint/residue decals.
 */
import {
  cameraViewMatrix,
  cos,
  float,
  max,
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
import {
  type FloatNode,
  hexGrid,
  puddleMask,
  type Vec2Node,
  type Vec3Node,
  type Vec4Node,
} from '../../../../engine/fx';
import { tintedAlbedo } from '../../../../engine/materials';
import { createWetConcreteWearNode } from '../../../../engine/materials/tslTextures';
import { HEX_ROW, HEX_W } from '../../../../sim/core';
import { Surface } from '../../../../sim/level';
import { condenserInlay } from '../finaleHall/inlay';
import { WEAR_BALANCE } from '../harmony/wearBalance';
import { SURFACE_WEAR } from '../harmony/wearTable';
import type { PaintLayer } from '../paint/paintLayer';
import type { TilesetSpec } from '../tilesets';
import { type FloorLook, WATER } from '../tuning';
import type { LevelUniforms } from '../uniforms';
import { brokenPlates, PLATES } from './brokenPlates';
import { type ScanSampler, sampleScan } from './floorDetail';
import { getPuddleNoiseLut, PUDDLE_LUT_PERIOD_M, sampleFloorMask } from './floorMask';
import type { TilesetFloorLook } from './floorSurfaces';
import { wearFloor } from './floorWear';
import type { WearMask } from './wearMask';

/**
 * Minimum roughness inside wet puddles and flooded floor patches.
 * Kept in the 0.24-0.28 wet-noir sheen band so local point lights produce rich
 * coloured reflections without clipping to blinding white mirror hotspots.
 */
export const PUDDLE_MIN_ROUGHNESS = 0.26;

/**
 * Minimum roughness on dry concrete and paving outside wet puddles.
 * Prevents low ORM texels from turning dry slabs glossy and competing with K-04's silhouette.
 */
export const DRY_FLOOR_MIN_ROUGHNESS = 0.58;

/**
 * Restrained environment-map intensity for floor slabs so wet puddles keep moody
 * chiaroscuro reflections without washing out or blowing out specular highlights.
 */
export const FLOOR_ENV_MAP_INTENSITY = 0.72;

/** Light the drops of Amber Dew give off by themselves, far below the marks of an attack. */
export const AMBER_DEW_GLOW = 0.2;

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
  /** Optional level floor mask (B channel holds pre-baked static puddle factor). */
  mask?: THREE.DataTexture;
  /** Worn paths and dirt along the walls, baked from the plan of the level (`wearMask.ts`). */
  wear?: WearMask;
  /** Level dimensions paired with `mask`. */
  level?: { w: number; h: number };
  /** Keep exact legacy runtime `puddleMask` in `?test=1` for bit-identical golden screenshots. */
  testMode?: boolean;
}

function isTestSearch(): boolean {
  const search = typeof globalThis !== 'undefined' ? globalThis.location?.search : '';
  return typeof search === 'string' && new URLSearchParams(search).get('test') === '1';
}

const toView = (n: Vec3Node): Vec3Node => normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz);
const lin = (hex: number) => new THREE.Color(hex);
const v3 = (c: THREE.Color) => vec3(c.r, c.g, c.b);

interface Finish {
  albedo: Vec3Node;
  rough: FloatNode;
  metal: FloatNode;
  /** Brightness of the scan before tinting; 0 without a tileset floor. */
  light: FloatNode;
}

/** Lowest roughness of dry ground: the shared floor, or that of a place whose floor is meant to shine. */
const dryMinimum = (o: FloorMaterialOptions) => o.surface?.look.minRoughness ?? DRY_FLOOR_MIN_ROUGHNESS;

/** Albedo and finish of the dry ground (before seams, water, and paint). */
function ground(o: FloorMaterialOptions, uvT: Vec2Node, orm: Vec4Node, sharp: ScanSampler | null): Finish {
  const { maps, look } = o;
  const s = o.surface;
  if (s) {
    const t = s.look;
    const tint = lin(t.tint);
    const gain = vec3(tint.r / s.mean.r, tint.g / s.mean.g, tint.b / s.mean.b);
    const scan = sharp ? sharp.read(maps.color).rgb : texture(maps.color, uvT).rgb;
    const raw = (sharp?.color ?? scan).mul(gain);
    let albedo: Vec3Node = mix(v3(tint), raw, t.contrast).max(float(0));
    if (t.motif === 'chalk_cells') {
      // Cyanotype (ref-33): the scan's dark cracks print as chalk-white borders between cells.
      const meanLum = s.mean.r * 0.3 + s.mean.g * 0.59 + s.mean.b * 0.11;
      const lum = scan.dot(vec3(0.3, 0.59, 0.11)).div(meanLum);
      albedo = mix(albedo, v3(lin(t.motifColor)), float(1).sub(smoothstep(0.4, 0.7, lum)));
    }
    return {
      albedo,
      rough: orm.g.mul(t.roughness).clamp(dryMinimum(o), 1),
      metal: orm.b.max(float(0.35)).mul(t.metalness),
      light: scan.r,
    };
  }
  const ts = o.tileset;
  const baseTint = new THREE.Color(look.tint);
  if (ts) baseTint.lerp(new THREE.Color(ts.floorTint), ts.whiteMode ? 0.85 : 0.45);
  return {
    albedo: tintedAlbedo(maps.color, uvT, baseTint, ts?.whiteMode ? 0.28 : look.contrast),
    rough: orm.g.mul(look.roughness).clamp(DRY_FLOOR_MIN_ROUGHNESS, 1),
    metal: orm.b.mul(look.metalness),
    light: float(0),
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
  const inTestMode = o.testMode ?? isTestSearch();
  const chalk = t?.motif === 'chalk_cells';
  const hex = hexGrid(p.sub(vec2(0.5 * HEX_W, 0.5 * HEX_ROW)), 1 / HEX_W, chalk ? 0.05 : 0.036);
  // The plain scan stays on the lower tiers and in test mode.
  const row = o.detail && ts && !inTestMode ? SURFACE_WEAR[ts.id] : null;
  const sharp = row && o.surface ? sampleScan(maps, uvT, hex.hash, o.surface.mean, row.detail) : null;
  const orm = sharp ? sharp.read(maps.orm) : texture(maps.orm, uvT);
  const g = ground(o, uvT, orm, sharp);
  const broken = o.flooded && !inTestMode && t?.brokenFlood === true;
  const plates = broken && o.detail ? brokenPlates() : null;
  const sheet = o.flooded && !broken;
  const nScale = t ? t.normalScale * (sheet ? 0.5 : 1) : look.normalScale;
  const nt = (sharp ? sharp.read(maps.normal) : texture(maps.normal, uvT)).xyz.mul(2).sub(1);
  const slope = sharp ? nt.xy.add(sharp.slope) : nt.xy;
  const groundN = vec3(slope.x.mul(nScale), slope.y.mul(nScale), nt.z);

  // 2. Crisp architectural hex paving seam + subtle per-slab tonal variation & static macro grime.
  const hexGroove = hex.edge.mul(sheet ? 0.2 : 0.62);
  const hexVar = hex.hash.mul(white ? 0.05 : 0.2).add(white ? 0.96 : 0.85);

  let grime: FloatNode;
  let wet: FloatNode;
  if (inTestMode) {
    grime = white ? float(1) : mx_noise_float(p.mul(0.14)).mul(0.18).add(0.91);
    // 3. Restrained physical wetness puddles (darkened albedo + crisp wet specular).
    const bias = float(look.wet + (t?.wet ?? 0)).add(mx_noise_float(p.mul(0.035)).mul(0.22));
    wet = o.flooded
      ? float(0.88)
      : puddleMask(p, bias, { frequency: WATER.puddleFrequency, rim: WATER.puddleRim });
  } else {
    // Live play: 1 pre-baked 2D LUT fetch (or floorMask.B) replaces 5x runtime mx_noise_float calls.
    const puddleLut = texture(getPuddleNoiseLut(), p.div(PUDDLE_LUT_PERIOD_M));
    grime = white ? float(1) : puddleLut.b.mul(2).sub(1).mul(0.18).add(0.91);
    if (o.flooded) {
      wet = plates?.wet ?? float(broken ? PLATES.plain : 0.88);
    } else if (o.mask && o.level && !t?.wet) {
      wet = sampleFloorMask(o.mask, o.level, p).b as unknown as FloatNode;
    } else {
      const bias = float(look.wet + (t?.wet ?? 0)).add(puddleLut.g.mul(2).sub(1).mul(0.22));
      wet = smoothstep(
        float(0.18),
        float(0.18 + WATER.puddleRim),
        puddleLut.r.mul(2).sub(1).add(bias),
      ) as unknown as FloatNode;
    }
  }

  // 4. Permanent combat paint & residue layer.
  const pigment = paint.shade(p, o.detail);
  const lying = float(1).sub(o.uniforms.paintHover.mul(0.82));
  // Paint fills the slab joints last: they stay visible through its thin middle.
  const floorCoverage = pigment.coverage.mul(float(1).sub(hexGroove.mul(0.45))).mul(lying);

  const groundWorld = normalize(vec3(groundN.x, groundN.z, groundN.y.negate()));
  let flatWorld: Vec3Node = vec3(0, 1, 0);
  if (o.flooded) {
    // Subtle deterministic rain-swell normal perturbation on standing flooded water.
    const tSw = o.uniforms.time.mul(WATER.swellSpeed);
    const waveGain = float(1).sub(o.uniforms.waterStill);
    const rx = sin(p.x.mul(WATER.rippleDensity * 1.6).add(tSw.mul(3.2)))
      .mul(WATER.swellStrength * 0.45)
      .mul(waveGain);
    const rz = cos(p.y.mul(WATER.rippleDensity * 1.4).sub(tSw.mul(2.7)))
      .mul(WATER.swellStrength * 0.45)
      .mul(waveGain);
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
  let rough: FloatNode = isAsphalt && !white ? g.rough.mul(1.08).clamp(dryMinimum(o), 1) : g.rough;
  let metal: FloatNode = g.metal;

  // Large marks under the paint stay legible from the normal gameplay camera.
  if (ts?.id === 'white_void') {
    // Bleached survey field. Pairs of graphite registration dots, no ruled grid.
    const d = p.mul(0.52).fract().sub(0.5).abs();
    const pin = float(1).sub(smoothstep(0.012, 0.024, d.length()));
    const cross = float(1)
      .sub(smoothstep(0.007, 0.012, d.x.min(d.y)))
      .mul(float(1).sub(smoothstep(0.045, 0.06, d.x.max(d.y))));
    albedo = mix(albedo, vec3(0.07, 0.055, 0.085), pin.max(cross.mul(0.65)));
  } else if (ts?.id === 'schematic_vellum') {
    // Overlapping ivory drawing sheets with petrol rules and a red binding margin.
    const sheetUv = p.div(vec2(6.4, 4.2)).fract();
    const rule = float(1).sub(smoothstep(0.002, 0.006, sheetUv.x.min(sheetUv.y)));
    const margin = float(1).sub(smoothstep(0.002, 0.005, sheetUv.x.sub(0.065).abs()));
    albedo = mix(albedo.mul(vec3(1, 0.91, 0.76)), vec3(0.045, 0.14, 0.19), rule.mul(0.78));
    albedo = mix(albedo, vec3(0.5, 0.08, 0.05), margin.mul(0.64));
  } else if (ts?.id === 'frost_monolith') {
    // Broad tilted ice strata with milky ridges. Vary width along each fault.
    const tilt = p.x.mul(0.27).add(p.y.mul(0.14)).add(p.y.mul(0.62).sin().mul(0.09)).fract();
    const frost = smoothstep(0.05, 0.91, tilt);
    albedo = albedo.mul(mix(vec3(0.45, 0.72, 0.92), vec3(1, 1, 1), frost));
    rough = mix(rough, float(0.32), float(1).sub(frost).mul(0.68));
  }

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
      wetRoughness: PUDDLE_MIN_ROUGHNESS,
    });
    albedo = mix(albedo, wear.colorNode, o.flooded ? 0.08 : 0.11);
    rough = mix(rough, wear.roughnessNode, 0.12).clamp(dryMinimum(o), 1);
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
      rough = mix(rough, orm.g.mul(0.5).add(PUDDLE_MIN_ROUGHNESS), hc);
      metal = mix(metal, float(0.78), hc);
    }
  } else {
    albedo = albedo.mul(float(1).sub(hexGroove.mul(white ? 0.12 : 0.35)));
  }

  if (row && sharp && ts) {
    const worn = wearFloor({ albedo, rough }, row.floor, hex, sharp.grain, o.wear);
    const [r, g, b] = WEAR_BALANCE[ts.id].floor;
    albedo = worn.albedo.mul(vec3(r, g, b)) as Vec3Node;
    rough = worn.rough.clamp(dryMinimum(o), 1);
  }

  if (plates) {
    albedo = albedo.mul(plates.height.mul(0.7).add(0.65)).mul(plates.crack.mul(-0.8).add(1));
    rough = mix(rough, float(0.95), plates.crack);
  }

  if (ts?.id === 'wet_room_finale') {
    const inlay = condenserInlay(p, albedo, rough);
    albedo = inlay.albedo;
    rough = inlay.rough;
  }
  const color = mix(albedo.mul(mix(vec3(1), pigment.stain, lying)), pigment.color, floorCoverage);
  const wetRough = Math.max(t?.wetRoughness ?? look.wetRoughness, PUDDLE_MIN_ROUGHNESS);
  let roughWet = mix(rough, float(wetRough), max(wetSpec.mul(0.8), hexGroove.mul(white ? 0.1 : 0.25))).clamp(
    PUDDLE_MIN_ROUGHNESS,
    1,
  );

  let foundryAlbedo: Vec3Node = color;
  let foundryMetal: FloatNode = metal;
  let foundryEmissive: Vec3Node = pigment.glow.mul(lying);

  if (ts?.floorMode === 'ferrofluid_wave' || ts?.id === 'ferrofluid_forge') {
    const tWave = o.uniforms.time;
    const waveA = sin(
      p.x
        .mul(3.6)
        .add(tWave.mul(1.35))
        .add(cos(p.y.mul(3.1).sub(tWave.mul(1.05))).mul(1.25)),
    )
      .mul(0.5)
      .add(0.5);
    const waveSwirl = mx_noise_float(p.mul(0.85).add(vec2(tWave.mul(0.18), tWave.negate().mul(0.14))))
      .mul(0.5)
      .add(0.5);
    const ferroCrest = smoothstep(0.52, 0.92, waveA.mul(0.6).add(waveSwirl.mul(0.4)));
    const ferroMask = max(wetSpec.mul(0.85), ferroCrest.mul(0.42)).mul(float(1).sub(floorCoverage));
    foundryAlbedo = mix(foundryAlbedo, vec3(0.16, 0.09, 0.06), ferroMask.mul(0.55));
    foundryMetal = mix(foundryMetal, float(0.88), ferroMask.mul(0.65));
    roughWet = mix(roughWet, float(PUDDLE_MIN_ROUGHNESS), ferroMask.mul(0.7)).clamp(PUDDLE_MIN_ROUGHNESS, 1);
    foundryEmissive = foundryEmissive.add(
      mix(vec3(0.78, 0.3, 0.08), vec3(0.1, 0.72, 0.68), ferroCrest).mul(ferroMask.mul(0.32)),
    );
  } else if (ts?.id === 'sodium_lightbox') {
    const tPulse = sin(o.uniforms.time.mul(2.2).add(p.x.mul(0.6)).add(p.y.mul(0.45)))
      .mul(0.25)
      .add(0.75);
    const seamGlow = hex.edge.mul(0.55).mul(tPulse).mul(float(1).sub(floorCoverage));
    foundryEmissive = foundryEmissive.add(vec3(0.95, 0.56, 0.14).mul(seamGlow.mul(0.42)));
  } else if (ts?.id === 'amber_dew') {
    // The honey drops of the set (its only bright pixels) hold a little light of their own. Nothing moves.
    const dew = smoothstep(0.08, 0.5, g.light).mul(float(1).sub(floorCoverage));
    foundryEmissive = foundryEmissive.add(vec3(0.88, 0.5, 0.1).mul(dew.mul(AMBER_DEW_GLOW)));
  } else if (ts?.id === 'hub_foundry') {
    const gratePulse = sin(o.uniforms.time.mul(1.6).add(p.x.mul(0.4)))
      .mul(0.2)
      .add(0.8);
    const slotGlow = hex.edge
      .mul(isGrate ? 0.55 : 0.2)
      .mul(gratePulse)
      .mul(float(1).sub(floorCoverage));
    foundryEmissive = foundryEmissive.add(vec3(0.9, 0.54, 0.16).mul(slotGlow.mul(0.25)));
  }

  const mat = new THREE.MeshStandardNodeMaterial();
  mat.name = `floor-${t?.set ?? look.set}${o.flooded ? '-flooded' : ''}`;
  mat.envMapIntensity = white ? 0.65 : FLOOR_ENV_MAP_INTENSITY * (broken ? PLATES.mirror : 1);
  mat.colorNode = vec4(foundryAlbedo, 1);
  mat.roughnessNode = mix(roughWet, pigment.roughness, floorCoverage).clamp(PUDDLE_MIN_ROUGHNESS, 1);
  const flatMix = wetSpec.mul(0.75);
  const bare = mix(groundWorld, flatWorld, o.flooded ? max(flatMix, o.uniforms.waterStill) : flatMix);
  mat.normalNode = toView(normalize(mix(bare, pigment.normal, floorCoverage.mul(0.8))));
  mat.metalnessNode = foundryMetal.mul(float(1).sub(floorCoverage)).mul(float(1).sub(wetSpec.mul(0.4)));
  // Guard against ORM sets packed with AO=0 when an AO source map was absent.
  // Paint mirrors far less of its bright surroundings than bare glaze or water does.
  const mirror = floorCoverage.mul(0.6).oneMinus();
  mat.aoNode = orm.r.max(float(0.18)).mul(mirror);
  mat.emissiveNode = foundryEmissive;
  return mat;
}
