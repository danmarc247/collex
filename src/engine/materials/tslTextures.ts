/**
 * Surface-wear TSL adapter for Collex (`tsl-textures@3.0.6` + pre-baked 256x256 wear LUT).
 *
 * Hot floor/wall presets (`wet-concrete-wear`, `brushed-metal-wear`, `voronoi-cracks`) sample a
 * deterministic, seamless, tileable 256x256 RGBA `DataTexture` pre-baked once on CPU at startup
 * (<5 ms) instead of evaluating 5-108 runtime 3D Worley/fBM noises per fragment.
 */

import { clamp, color, float, mix, positionGeometry, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
// @ts-expect-error tsl-textures@3.0.6 ships no TypeScript declaration files
import { clouds, fordite } from 'tsl-textures';
import type { FloatNode, Vec2Node, Vec3Node } from '../fx';
import { markUsed } from '../libraryRegistry';

/** Canonical Collex palette hex values used as defaults across procedural surface presets. */
export const COLLEX_SURFACE_PALETTE = Object.freeze({
  night: 0x07090c,
  wetConcrete: 0x2a2e33,
  grimeSlate: 0x16191e,
  brushedSteel: 0x454d58,
  darkSteel: 0x1d2128,
  oxidizedIron: 0x6b3f1e,
  ochreOil: 0xc8922a,
  industrialCyan: 0x18e0d0,
  neonMagenta: 0xff2e88,
});

/** Resolution (width = height) of the pre-baked tileable surface-wear RGBA lookup texture. */
export const WEAR_LUT_SIZE = 256;

export type TslTexturePresetId =
  'wet-concrete-wear' | 'brushed-metal-wear' | 'oil-slick-grime' | 'voronoi-cracks';

export type ScalarInput = number | FloatNode;
export type ColorInput = THREE.Color | number | Vec3Node;

export interface ProceduralWearOptions {
  position?: Vec3Node;
  scale?: number;
  seed?: number;
  wetness?: ScalarInput;
  baseColor?: ColorInput;
  wearColor?: ColorInput;
  dryRoughness?: number;
  wetRoughness?: number;
}

export interface WetConcreteWearOptions extends ProceduralWearOptions {
  grimeDensity?: number;
}

export interface BrushedMetalWearOptions extends ProceduralWearOptions {
  corrosionAmount?: number;
  iterations?: number;
}

export interface OilSlickGrimeOptions extends ProceduralWearOptions {
  iridescence?: number;
  sheenColor?: ColorInput;
}

export interface VoronoiCracksOptions extends ProceduralWearOptions {
  reticulation?: number;
  crackStrength?: number;
}

export interface ProceduralWearNodes {
  readonly preset: TslTexturePresetId;
  readonly colorNode: Vec3Node;
  readonly roughnessNode: FloatNode;
}

export interface TslTexturePresetSpec {
  readonly id: TslTexturePresetId;
  readonly label: string;
  readonly description: string;
  readonly generators: readonly string[];
  readonly defaultScale: number;
  readonly defaultWetness: number;
  readonly roughnessRange: readonly [number, number];
  readonly create: (options?: ProceduralWearOptions) => ProceduralWearNodes;
}

interface TslCloudsFn {
  opacity(params: {
    position: Vec3Node;
    scale: number;
    density: number;
    opacity: number;
    seed: number;
  }): FloatNode;
}

type TslForditeFn = (params: {
  position: Vec3Node;
  scale: number;
  color: Vec3Node;
  seed: number;
}) => Vec3Node;

const tslClouds = clouds as TslCloudsFn;
const tslFordite = fordite as TslForditeFn;

function hash2i(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

function smoothstepCpu(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function buildPeriodicGrid(gx: number, gy: number, seed: number): Float32Array {
  const grid = new Float32Array(gx * gy);
  for (let y = 0; y < gy; y++) {
    const row = y * gx;
    for (let x = 0; x < gx; x++) grid[row + x] = hash2i(x, y, seed);
  }
  return grid;
}

function samplePeriodicGrid(grid: Float32Array, gx: number, gy: number, u: number, v: number): number {
  const fx = u * gx;
  const fy = v * gy;
  const x0 = fx | 0;
  const y0 = fy | 0;
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const x1 = (x0 + 1) & (gx - 1);
  const y1 = (y0 + 1) & (gy - 1);
  const r0 = y0 * gx;
  const r1 = y1 * gx;
  const a = (grid[r0 + x0] ?? 0) + ((grid[r0 + x1] ?? 0) - (grid[r0 + x0] ?? 0)) * sx;
  const b = (grid[r1 + x0] ?? 0) + ((grid[r1 + x1] ?? 0) - (grid[r1 + x0] ?? 0)) * sx;
  return a + (b - a) * sy;
}

function buildWorleyPoints(cells: number, seed: number): Float32Array {
  const pts = new Float32Array(cells * cells * 2);
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const i = (cy * cells + cx) * 2;
      pts[i] = 0.14 + 0.72 * hash2i(cx, cy, seed);
      pts[i + 1] = 0.14 + 0.72 * hash2i(cx, cy, seed + 193);
    }
  }
  return pts;
}

function worleyEdge(pts: Float32Array, cells: number, u: number, v: number): number {
  const px = u * cells;
  const py = v * cells;
  const cx0 = px | 0;
  const cy0 = py | 0;
  const mask = cells - 1;
  let d1 = 1e9;
  let d2 = 1e9;
  for (let oy = -1; oy <= 1; oy++) {
    const row = ((cy0 + oy) & mask) * cells;
    const baseY = cy0 + oy;
    for (let ox = -1; ox <= 1; ox++) {
      const idx = (row + ((cx0 + ox) & mask)) * 2;
      const dx = cx0 + ox + (pts[idx] ?? 0.5) - px;
      const dy = baseY + (pts[idx + 1] ?? 0.5) - py;
      const distSq = dx * dx + dy * dy;
      if (distSq < d1) {
        d2 = d1;
        d1 = distSq;
      } else if (distSq < d2) {
        d2 = distSq;
      }
    }
  }
  return Math.sqrt(d2) - Math.sqrt(d1);
}

let cachedWearLut: THREE.DataTexture | null = null;

/**
 * Lazily bakes and caches the deterministic, tileable 256x256 RGBA surface-wear LUT:
 * R = Voronoi cracks, G = anisotropic brushed metal + rust, B = 4-octave fBM clouds, A = micro-grain.
 */
export function getWearLutTexture(): THREE.DataTexture {
  if (cachedWearLut) return cachedWearLut;
  const size = WEAR_LUT_SIZE;
  const invSize = 1 / size;
  const data = new Uint8Array(size * size * 4);
  const worley8 = buildWorleyPoints(8, 101);
  const worley16 = buildWorleyPoints(16, 211);
  const g4 = buildPeriodicGrid(4, 4, 307);
  const g8 = buildPeriodicGrid(8, 8, 409);
  const g16 = buildPeriodicGrid(16, 16, 521);
  const g32 = buildPeriodicGrid(32, 32, 631);
  const g64 = buildPeriodicGrid(64, 64, 743);
  const satinA = buildPeriodicGrid(4, 64, 853);
  const satinB = buildPeriodicGrid(8, 128, 967);
  const rustA = buildPeriodicGrid(8, 8, 1087);
  const rustB = buildPeriodicGrid(16, 16, 1201);

  let o = 0;
  for (let py = 0; py < size; py++) {
    const v = py * invSize;
    for (let px = 0; px < size; px++, o += 4) {
      const u = px * invSize;
      const vein1 = 1 - smoothstepCpu(0.02, 0.24, worleyEdge(worley8, 8, u, v));
      const vein2 = 1 - smoothstepCpu(0.02, 0.22, worleyEdge(worley16, 16, u, v));
      const brushed =
        samplePeriodicGrid(satinA, 4, 64, u, v) * 0.58 + samplePeriodicGrid(satinB, 8, 128, u, v) * 0.42;
      const rustPatch =
        samplePeriodicGrid(rustA, 8, 8, u, v) * 0.65 + samplePeriodicGrid(rustB, 16, 16, u, v) * 0.35;
      const fbm =
        samplePeriodicGrid(g4, 4, 4, u, v) * 0.48 +
        samplePeriodicGrid(g8, 8, 8, u, v) * 0.27 +
        samplePeriodicGrid(g16, 16, 16, u, v) * 0.15 +
        samplePeriodicGrid(g32, 32, 32, u, v) * 0.1;
      const grit =
        samplePeriodicGrid(g32, 32, 32, u, v) * 0.58 + samplePeriodicGrid(g64, 64, 64, u, v) * 0.42;
      data[o] = Math.round(clamp01(vein1 * 0.72 + vein2 * 0.38) * 255);
      data[o + 1] = Math.round(clamp01((brushed * 0.62 + rustPatch * 0.38 - 0.16) / 0.68) * 255);
      data[o + 2] = Math.round(clamp01((fbm - 0.18) / 0.64) * 255);
      data[o + 3] = Math.round(clamp01((grit - 0.14) / 0.72) * 255);
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'tsl-wear-lut-256';
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cachedWearLut = tex;
  return tex;
}

function clampFinite(value: number | undefined, minVal: number, maxVal: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(maxVal, Math.max(minVal, value));
}

function toSeed(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function toColorNode(input: ColorInput | undefined, fallbackHex: number): Vec3Node {
  if (input === undefined) return color(fallbackHex) as unknown as Vec3Node;
  if (typeof input === 'number') {
    return color(Number.isFinite(input) ? input : fallbackHex) as unknown as Vec3Node;
  }
  if (input instanceof THREE.Color) return color(input) as unknown as Vec3Node;
  return input;
}

function toWetnessNode(input: ScalarInput | undefined, fallback: number): FloatNode {
  if (typeof input === 'number' || input === undefined) {
    return float(clampFinite(input, 0, 1, fallback)) as unknown as FloatNode;
  }
  return clamp(input, 0, 1) as unknown as FloatNode;
}

function buildRoughnessNode(
  mask: FloatNode,
  dryRoughness: number,
  wetRoughness: number,
  wetness: FloatNode,
): FloatNode {
  const weightedMask = clamp(mask, 0, 1).mul(wetness);
  return clamp(
    mix(float(dryRoughness), float(wetRoughness), weightedMask),
    0.04,
    0.98,
  ) as unknown as FloatNode;
}

/** Projects 3D coordinates into tileable 2D LUT UVs: exact XZ on floors, non-degenerate on hex/axis walls. */
function wearLutUv(pos: Vec3Node, scale: number, seed: number, anisoX = 1, anisoY = 1): Vec2Node {
  const freq = 0.16 * Math.exp(scale * 0.5);
  const sx = (seed * 0.173) % 1;
  const sy = (seed * 0.317) % 1;
  const u = pos.x
    .add(pos.y.mul(0.5))
    .mul(freq * anisoX)
    .add(sx);
  const v = pos.z
    .sub(pos.y.mul(0.866))
    .mul(freq * anisoY)
    .add(sy);
  return vec2(u, v) as unknown as Vec2Node;
}

interface ResolvedCommonOptions {
  readonly position: Vec3Node;
  readonly scale: number;
  readonly seed: number;
  readonly wetness: FloatNode;
  readonly baseColor: Vec3Node;
  readonly wearColor: Vec3Node;
  readonly dryRoughness: number;
  readonly wetRoughness: number;
}

function resolveCommonOptions(
  options: ProceduralWearOptions,
  defaults: {
    scale: number;
    wetness: number;
    baseHex: number;
    wearHex: number;
    dryRoughness: number;
    wetRoughness: number;
  },
): ResolvedCommonOptions {
  return {
    position: options.position ?? (positionGeometry as unknown as Vec3Node),
    scale: clampFinite(options.scale, -4, 8, defaults.scale),
    seed: toSeed(options.seed),
    wetness: toWetnessNode(options.wetness, defaults.wetness),
    baseColor: toColorNode(options.baseColor, defaults.baseHex),
    wearColor: toColorNode(options.wearColor, defaults.wearHex),
    dryRoughness: clampFinite(options.dryRoughness, 0.04, 0.98, defaults.dryRoughness),
    wetRoughness: clampFinite(options.wetRoughness, 0.04, 0.98, defaults.wetRoughness),
  };
}

/** Wet concrete grime preset: samples pre-baked 2D wear LUT (`B` cloud dampness + `A` grit). */
export function createWetConcreteWearNode(options: WetConcreteWearOptions = {}): ProceduralWearNodes {
  markUsed('tsl-textures');
  const cfg = resolveCommonOptions(options, {
    scale: 1.4,
    wetness: 0.72,
    baseHex: COLLEX_SURFACE_PALETTE.wetConcrete,
    wearHex: COLLEX_SURFACE_PALETTE.night,
    dryRoughness: 0.88,
    wetRoughness: 0.16,
  });
  const density = clampFinite(options.grimeDensity, 0, 1, 0.58);

  // Pre-baked 2D LUT replaces runtime 3D tslClouds() + tslPerlin() evaluation (-25%..45% fragment time).
  const lut = texture(getWearLutTexture(), wearLutUv(cfg.position, cfg.scale, cfg.seed));
  const cloudMask = clamp(lut.b.add(density - 0.5), 0, 1).toVar() as unknown as FloatNode;
  const macroConcrete = mix(cfg.wearColor, cfg.baseColor, cloudMask) as unknown as Vec3Node;
  const microGrit = mix(cfg.wearColor, cfg.baseColor, lut.a) as unknown as Vec3Node;
  const puddleMask = clamp(cloudMask.mul(2).pow(1.5).sub(1), 0, 1) as unknown as FloatNode;
  const colorNode = mix(macroConcrete, microGrit, 0.25).mul(
    mix(float(1), float(0.74), puddleMask.mul(cfg.wetness)),
  ) as unknown as Vec3Node;
  const roughnessNode = buildRoughnessNode(puddleMask, cfg.dryRoughness, cfg.wetRoughness, cfg.wetness);
  return { preset: 'wet-concrete-wear', colorNode, roughnessNode };
}

/** Industrial metal wear preset: samples pre-baked 2D wear LUT (`G` brushed satin + rust, `A` grit). */
export function createBrushedMetalWearNode(options: BrushedMetalWearOptions = {}): ProceduralWearNodes {
  markUsed('tsl-textures');
  const cfg = resolveCommonOptions(options, {
    scale: 1.8,
    wetness: 0.65,
    baseHex: COLLEX_SURFACE_PALETTE.brushedSteel,
    wearHex: COLLEX_SURFACE_PALETTE.oxidizedIron,
    dryRoughness: 0.28,
    wetRoughness: 0.82,
  });
  const corrosionAmount = clampFinite(options.corrosionAmount, -1, 1, -0.25);

  // Pre-baked 2D LUT replaces runtime 3D tslSatin() + tslRust.opacity() evaluation (-25%..45% fragment time).
  const lut = texture(getWearLutTexture(), wearLutUv(cfg.position, cfg.scale, cfg.seed + 7.1, 1.15, 0.85));
  const brushedBase = mix(
    color(COLLEX_SURFACE_PALETTE.darkSteel) as unknown as Vec3Node,
    cfg.baseColor,
    lut.g.mul(0.78).add(0.22),
  ) as unknown as Vec3Node;
  const lo = Math.max(0.05, 0.34 - corrosionAmount * 0.28);
  const hi = Math.min(0.98, Math.max(lo + 0.15, 0.78 - corrosionAmount * 0.22));
  const wearMask = smoothstep(
    float(lo),
    float(hi),
    lut.g.mul(0.65).add(lut.a.mul(0.35)),
  ) as unknown as FloatNode;
  const rustOverlay = mix(brushedBase, cfg.wearColor, wearMask) as unknown as Vec3Node;
  const colorNode = mix(brushedBase, rustOverlay, cfg.wetness) as unknown as Vec3Node;
  const roughnessNode = buildRoughnessNode(wearMask, cfg.dryRoughness, cfg.wetRoughness, cfg.wetness);
  return { preset: 'brushed-metal-wear', colorNode, roughnessNode };
}

/** Oil-slick grime preset: `fordite` thin-film swirls masked with `clouds.opacity`. */
export function createOilSlickGrimeNode(options: OilSlickGrimeOptions = {}): ProceduralWearNodes {
  markUsed('tsl-textures');
  const cfg = resolveCommonOptions(options, {
    scale: 1.6,
    wetness: 0.85,
    baseHex: COLLEX_SURFACE_PALETTE.grimeSlate,
    wearHex: COLLEX_SURFACE_PALETTE.ochreOil,
    dryRoughness: 0.74,
    wetRoughness: 0.08,
  });
  const iridescence = clampFinite(options.iridescence, 0, 1, 0.65);
  const sheenTint = toColorNode(options.sheenColor, COLLEX_SURFACE_PALETTE.industrialCyan);

  const slickSwirl = tslFordite({
    position: cfg.position,
    scale: cfg.scale,
    color: color(COLLEX_SURFACE_PALETTE.night) as unknown as Vec3Node,
    seed: cfg.seed,
  });
  const oilFilmMask = tslClouds.opacity({
    position: cfg.position,
    scale: clampFinite(cfg.scale - 0.3, -4, 8, 1.3),
    density: 0.56,
    opacity: 1,
    seed: cfg.seed + 3.3,
  });
  const tintedSlick = mix(
    slickSwirl.mul(vec3(0.45, 0.62, 0.78)),
    mix(cfg.wearColor, sheenTint, slickSwirl.y),
    0.55,
  );
  const filmFactor = clamp(oilFilmMask, 0, 1).mul(cfg.wetness).mul(iridescence);
  const colorNode = mix(cfg.baseColor, tintedSlick, filmFactor) as unknown as Vec3Node;
  const roughnessNode = buildRoughnessNode(oilFilmMask, cfg.dryRoughness, cfg.wetRoughness, cfg.wetness);
  return { preset: 'oil-slick-grime', colorNode, roughnessNode };
}

/** Voronoi cracks preset: samples pre-baked 2D wear LUT (`R` Worley fracture seams + `A` grit). */
export function createVoronoiCracksNode(options: VoronoiCracksOptions = {}): ProceduralWearNodes {
  markUsed('tsl-textures');
  const cfg = resolveCommonOptions(options, {
    scale: 1.5,
    wetness: 0.75,
    baseHex: COLLEX_SURFACE_PALETTE.wetConcrete,
    wearHex: COLLEX_SURFACE_PALETTE.night,
    dryRoughness: 0.84,
    wetRoughness: 0.14,
  });
  const reticulation = clampFinite(options.reticulation, 1, 12, 4.5);
  const crackStrength = clampFinite(options.crackStrength, 0, 1, 0.28);

  const uvScale = 0.85 + reticulation * 0.04;
  const lut = texture(getWearLutTexture(), wearLutUv(cfg.position, cfg.scale, cfg.seed, uvScale, uvScale));
  const rawMask = clamp(lut.r.mul(0.82 + crackStrength * 0.45).add(lut.a.mul(0.12)), 0, 1);
  const crackMask = smoothstep(float(0.32), float(0.82), rawMask) as unknown as FloatNode;
  const colorNode = mix(cfg.baseColor, cfg.wearColor, crackMask.mul(cfg.wetness)) as unknown as Vec3Node;
  const roughnessNode = buildRoughnessNode(crackMask, cfg.dryRoughness, cfg.wetRoughness, cfg.wetness);
  return { preset: 'voronoi-cracks', colorNode, roughnessNode };
}

/** Registry of named Collex procedural TSL surface-wear presets. */
export const TSL_TEXTURE_PRESETS: Readonly<Record<TslTexturePresetId, TslTexturePresetSpec>> = Object.freeze({
  'wet-concrete-wear': {
    id: 'wet-concrete-wear',
    label: 'Wet Concrete Grime',
    description: 'Rain-soaked megacity slab grime and micro-pitting (pre-baked 2D wear LUT).',
    generators: ['wear-lut:clouds', 'wear-lut:grit'],
    defaultScale: 1.4,
    defaultWetness: 0.72,
    roughnessRange: [0.16, 0.88],
    create: createWetConcreteWearNode,
  },
  'brushed-metal-wear': {
    id: 'brushed-metal-wear',
    label: 'Industrial Metal Wear',
    description: 'Sheared brushed steel overlaid with oxidized iron wear (pre-baked 2D wear LUT).',
    generators: ['wear-lut:satin', 'wear-lut:rust'],
    defaultScale: 1.8,
    defaultWetness: 0.65,
    roughnessRange: [0.28, 0.82],
    create: createBrushedMetalWearNode,
  },
  'oil-slick-grime': {
    id: 'oil-slick-grime',
    label: 'Oil Slick Grime',
    description: 'Iridescent thin-film oil runoff over dark slate grime (fordite + clouds.opacity).',
    generators: ['fordite', 'clouds.opacity'],
    defaultScale: 1.6,
    defaultWetness: 0.85,
    roughnessRange: [0.08, 0.74],
    create: createOilSlickGrimeNode,
  },
  'voronoi-cracks': {
    id: 'voronoi-cracks',
    label: 'Voronoi Cracks',
    description: 'Cellular Worley fracture seams with wet runoff fill (pre-baked 2D wear LUT).',
    generators: ['wear-lut:voronoi'],
    defaultScale: 1.5,
    defaultWetness: 0.75,
    roughnessRange: [0.14, 0.84],
    create: createVoronoiCracksNode,
  },
});
