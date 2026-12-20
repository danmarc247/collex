/**
 * Tree-shaken `tsl-textures@3.0.6` procedural surface-wear adapter for Collex.
 *
 * `tsl-textures@3.0.6` only exposes `"."` (`./dist/tsl-textures.js`) and `"./tsl-textures.js"` in
 * `package.json` `"exports"`, so this adapter imports named ESM generators directly from
 * `'tsl-textures'` (tree-shaken by Vite/Rollup) and wraps them with strict TypeScript types.
 *
 * Every preset builds standard fragment/vertex TSL node graphs (no compute shaders, no
 * `tangentLocal` dependency, no legacy GLSL) so materials compile identically on WebGPU (WGSL)
 * and `?forceWebGL=1` (WebGL 2 GLSL).
 */

import { clamp, color, float, mix, positionGeometry, smoothstep, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
// @ts-expect-error tsl-textures@3.0.6 ships no TypeScript declaration files
import { clouds, fordite, perlinNoise, reticularVeins, rust, satin } from 'tsl-textures';
import type { FloatNode, Vec3Node } from '../fx/tsl';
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

export type TslTexturePresetId =
  'wet-concrete-wear' | 'brushed-metal-wear' | 'oil-slick-grime' | 'voronoi-cracks';

export type ScalarInput = number | FloatNode;
export type ColorInput = THREE.Color | number | Vec3Node;

export interface ProceduralWearOptions {
  /** Position node sampled by the procedural texture (defaults to `positionGeometry`). */
  position?: Vec3Node;
  /** Generator scale exponent (clamped to `[-4, 8]`). */
  scale?: number;
  /** Deterministic seed offset (defaults to `0`). */
  seed?: number;
  /** Wetness or grime intensity in `[0, 1]`, or a dynamic `FloatNode` (e.g. a uniform). */
  wetness?: ScalarInput;
  /** Primary surface albedo color. */
  baseColor?: ColorInput;
  /** Secondary grime, wear, or crack accent color. */
  wearColor?: ColorInput;
  /** Roughness of dry/unworn surface regions in `[0.04, 0.98]`. */
  dryRoughness?: number;
  /** Roughness of wet/worn surface regions in `[0.04, 0.98]`. */
  wetRoughness?: number;
}

export interface WetConcreteWearOptions extends ProceduralWearOptions {
  /** Grime cloud coverage density in `[0, 1]` (defaults to `0.58`). */
  grimeDensity?: number;
}

export interface BrushedMetalWearOptions extends ProceduralWearOptions {
  /** Rust/wear threshold offset in `[-1, 1]` (defaults to `-0.25`). */
  corrosionAmount?: number;
  /** Fractal rust octaves in `[1, 8]` (defaults to `4` for fast WebGL 2 shader compilation). */
  iterations?: number;
}

export interface OilSlickGrimeOptions extends ProceduralWearOptions {
  /** Thin-film iridescence strength in `[0, 1]` (defaults to `0.65`). */
  iridescence?: number;
  /** Secondary neon oil sheen tint (defaults to industrial cyan). */
  sheenColor?: ColorInput;
}

export interface VoronoiCracksOptions extends ProceduralWearOptions {
  /** Secondary crack reticulation multiplier in `[1, 12]` (defaults to `4.5`). */
  reticulation?: number;
  /** Secondary crack & pit strength in `[0, 1]` (defaults to `0.28`). */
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
  (params: {
    position: Vec3Node;
    scale: number;
    density: number;
    color: Vec3Node;
    subcolor: Vec3Node;
    seed: number;
  }): Vec3Node;
  opacity(params: {
    position: Vec3Node;
    scale: number;
    density: number;
    opacity: number;
    seed: number;
  }): FloatNode;
}

type TslPerlinNoiseFn = (params: {
  position: Vec3Node;
  scale: number;
  balance: number;
  contrast: number;
  color: Vec3Node;
  background: Vec3Node;
  seed: number;
}) => Vec3Node;

type TslSatinFn = (params: {
  position: Vec3Node;
  scale: number;
  color: Vec3Node;
  background: Vec3Node;
  seed: number;
}) => Vec3Node;

interface TslRustFn {
  (params: {
    position: Vec3Node;
    scale: number;
    iterations: number;
    amount: number;
    noise: number;
    noiseScale: number;
    color: Vec3Node;
    background: Vec3Node;
    seed: number;
  }): Vec3Node;
  opacity(params: {
    position: Vec3Node;
    scale: number;
    iterations: number;
    amount: number;
    opacity: number;
    seed: number;
  }): FloatNode;
}

type TslReticularVeinsFn = (params: {
  position: Vec3Node;
  scale: number;
  reticulation: number;
  strength: number;
  organelles: number;
  color: Vec3Node;
  background: Vec3Node;
  seed: number;
}) => Vec3Node;

type TslForditeFn = (params: {
  position: Vec3Node;
  scale: number;
  color: Vec3Node;
  seed: number;
}) => Vec3Node;

const tslClouds = clouds as TslCloudsFn;
const tslPerlin = perlinNoise as TslPerlinNoiseFn;
const tslSatin = satin as TslSatinFn;
const tslRust = rust as TslRustFn;
const tslReticularVeins = reticularVeins as TslReticularVeinsFn;
const tslFordite = fordite as TslForditeFn;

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
  const blended = mix(float(dryRoughness), float(wetRoughness), weightedMask);
  return clamp(blended, 0.04, 0.98) as unknown as FloatNode;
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

/**
 * Wet concrete grime preset: layered 4-octave `clouds` damp patches + `perlinNoise` surface grit.
 * Suitable for Sector Zero floor slabs, barricades, and rain-slicked bunker walls.
 */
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

  const macroConcrete = tslClouds({
    position: cfg.position,
    scale: cfg.scale,
    density,
    color: cfg.baseColor,
    subcolor: cfg.wearColor,
    seed: cfg.seed,
  });

  const microGrit = tslPerlin({
    position: cfg.position,
    scale: clampFinite(cfg.scale + 1.8, -4, 8, 3.2),
    balance: 0.05,
    contrast: 0.45,
    color: cfg.baseColor,
    background: cfg.wearColor,
    seed: cfg.seed + 13.7,
  });

  const puddleMask = tslClouds.opacity({
    position: cfg.position,
    scale: cfg.scale,
    density,
    opacity: 1,
    seed: cfg.seed,
  });

  const colorNode = mix(macroConcrete, microGrit, 0.25).mul(
    mix(float(1), float(0.74), puddleMask.mul(cfg.wetness)),
  ) as unknown as Vec3Node;

  const roughnessNode = buildRoughnessNode(puddleMask, cfg.dryRoughness, cfg.wetRoughness, cfg.wetness);

  return {
    preset: 'wet-concrete-wear',
    colorNode,
    roughnessNode,
  };
}

/**
 * Industrial metal wear preset: sheared `satin` brushed steel overlaid with oxidized `rust` pitting.
 * Suitable for bulkheads, gantries, weapons, and K-04 industrial armor trim.
 */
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
  const iterations = Math.round(clampFinite(options.iterations, 1, 8, 4));

  const brushedBase = tslSatin({
    position: cfg.position,
    scale: cfg.scale,
    color: cfg.baseColor,
    background: color(COLLEX_SURFACE_PALETTE.darkSteel) as unknown as Vec3Node,
    seed: cfg.seed,
  });

  const rustOverlay = tslRust({
    position: cfg.position,
    scale: cfg.scale,
    iterations,
    amount: corrosionAmount,
    noise: 0.55,
    noiseScale: 0.6,
    color: cfg.wearColor,
    background: brushedBase,
    seed: cfg.seed + 7.1,
  });

  // `rust.opacity` returns 1 on clean metal and drops toward 0 on oxidized patches; invert for wear mask.
  const cleanMask = tslRust.opacity({
    position: cfg.position,
    scale: cfg.scale,
    iterations,
    amount: corrosionAmount,
    opacity: 0.7,
    seed: cfg.seed + 7.1,
  });
  const wearMask = clamp(cleanMask, 0, 1).oneMinus() as unknown as FloatNode;

  const colorNode = mix(brushedBase, rustOverlay, cfg.wetness) as unknown as Vec3Node;
  const roughnessNode = buildRoughnessNode(wearMask, cfg.dryRoughness, cfg.wetRoughness, cfg.wetness);

  return {
    preset: 'brushed-metal-wear',
    colorNode,
    roughnessNode,
  };
}

/**
 * Oil-slick grime preset: `fordite` thin-film interference swirls masked into dark Sector Zero
 * runoff using `clouds.opacity`. Produces slick specular oil patches over matte asphalt grime.
 */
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

  return {
    preset: 'oil-slick-grime',
    colorNode,
    roughnessNode,
  };
}

/**
 * Voronoi cracks preset: dual-octave `reticularVeins` cellular fracture network filled with dark
 * sludge or ochre runoff. Produces sharp concrete fissures and damp seam speculars.
 */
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

  const rawMask = tslReticularVeins({
    position: cfg.position,
    scale: cfg.scale,
    reticulation,
    strength: crackStrength,
    organelles: 0.18,
    color: color(0xffffff) as unknown as Vec3Node,
    background: color(0x000000) as unknown as Vec3Node,
    seed: cfg.seed,
  }).x;

  const crackMask = smoothstep(float(0.32), float(0.82), clamp(rawMask, 0, 1)) as unknown as FloatNode;
  const colorNode = mix(cfg.baseColor, cfg.wearColor, crackMask.mul(cfg.wetness)) as unknown as Vec3Node;
  const roughnessNode = buildRoughnessNode(crackMask, cfg.dryRoughness, cfg.wetRoughness, cfg.wetness);

  return {
    preset: 'voronoi-cracks',
    colorNode,
    roughnessNode,
  };
}

/** Registry of named Collex procedural TSL surface-wear presets. */
export const TSL_TEXTURE_PRESETS: Readonly<Record<TslTexturePresetId, TslTexturePresetSpec>> = Object.freeze({
  'wet-concrete-wear': {
    id: 'wet-concrete-wear',
    label: 'Wet Concrete Grime',
    description: 'Rain-soaked megacity slab grime and micro-pitting (clouds + perlinNoise).',
    generators: ['clouds', 'clouds.opacity', 'perlinNoise'],
    defaultScale: 1.4,
    defaultWetness: 0.72,
    roughnessRange: [0.16, 0.88],
    create: createWetConcreteWearNode,
  },
  'brushed-metal-wear': {
    id: 'brushed-metal-wear',
    label: 'Industrial Metal Wear',
    description: 'Sheared brushed steel overlaid with oxidized iron wear (satin + rust).',
    generators: ['satin', 'rust', 'rust.opacity'],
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
    description: 'Cellular Worley fracture seams with wet runoff fill (reticularVeins).',
    generators: ['reticularVeins'],
    defaultScale: 1.5,
    defaultWetness: 0.75,
    roughnessRange: [0.14, 0.84],
    create: createVoronoiCracksNode,
  },
});

/** Builds procedural wear `colorNode` and `roughnessNode` for any named preset ID. */
export function createProceduralWearNodes(
  preset: TslTexturePresetId,
  options: ProceduralWearOptions = {},
): ProceduralWearNodes {
  return TSL_TEXTURE_PRESETS[preset].create(options);
}

/**
 * Applies a procedural wear preset (or pre-built node pair) onto a `MeshStandardNodeMaterial`.
 * Returns the applied `{ preset, colorNode, roughnessNode }` for optional inspection or reuse.
 */
export function applyProceduralWear(
  material: THREE.MeshStandardNodeMaterial,
  wear: ProceduralWearNodes | TslTexturePresetId,
  options?: ProceduralWearOptions,
): ProceduralWearNodes {
  const nodes = typeof wear === 'string' ? createProceduralWearNodes(wear, options) : wear;
  material.colorNode = nodes.colorNode;
  material.roughnessNode = nodes.roughnessNode;
  material.needsUpdate = true;
  return nodes;
}
