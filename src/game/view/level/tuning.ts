/**
 * Level view tuning: every look number of the level renderer in one table.
 *
 * Colours are 0xRRGGBB in sRGB (palette from GAME.md, Quality bar, Look). Distances in metres,
 * times in seconds, intensities in three.js physical units unless noted. Tier-dependent counts
 * and switches are in `TIER`. Change values here, not in the modules.
 */
import type { SurfaceId } from '../../../engine/assets/manifest';
import type { TierName } from '../../../engine/quality';
import { Surface } from '../../../sim/level';

export const PALETTE = {
  night: 0x07090c,
  wetConcrete: 0x2a2e33,
  sodium: 0xffb347,
  cyan: 0x18e0d0,
  magenta: 0xff2e88,
  crimson: 0xd1123f,
  ochre: 0xc8922a,
  ultraviolet: 0x7a3cff,
} as const;

/** The size the monuments of a level are measured against. The hero model itself is 1.7 m (GAME.md). */
export const HERO_HEIGHT_M = 1.8;

/** Sky, fog and ambient fill. */
export const ATMOSPHERE = {
  background: 0x06080c,
  fogColor: 0x090d14,
  /** FogExp2 density per metre. */
  fogDensity: 0.019,
  hemiSky: 0x3e567e,
  hemiGround: 0x201812,
  hemiIntensity: 1.15,
  /** scene.environmentIntensity of the generated neon environment. */
  environmentIntensity: 0.9,
} as const;

/** The one shadow-casting "sodium floodlight" key light. */
export const KEY_LIGHT = {
  color: 0xffce92,
  intensity: 1.65,
  /** Direction the light comes from (normalised in code). */
  from: { x: -0.55, y: 1, z: -0.35 },
  distance: 48,
  /** Half size of the shadow frustum in live play (tight viewport box for crisp texels & culling). */
  halfSize: 24,
  /** Legacy wide shadow frustum half-size preserved in `testMode` for bit-identical golden screenshots. */
  testHalfSize: 36,
  near: 1,
  far: 120,
  bias: -0.0006,
  normalBias: 0.02,
  /** Soft edge of a shadow in metres. Wider than a leg, it wipes out the legs and figures seem to hover. */
  edge: 0.05,
} as const;

/** Surface kinds of the floor: which PBR set, how it is tinted, how wet it gets. */
export interface FloorLook {
  set: SurfaceId;
  /** Target mean albedo (sRGB hex). */
  tint: number;
  /** Variation kept from the scan (0 flat .. 1 full). */
  contrast: number;
  /** Puddle bias -1 (dry) .. 1 (all water). */
  wet: number;
  /** Roughness of dry ground (multiplied with the ORM roughness). */
  roughness: number;
  /** Roughness inside puddles. */
  wetRoughness: number;
  /** Albedo multiplier inside puddles (water darkens). */
  wetDarken: number;
  /** Normal map strength. */
  normalScale: number;
  metalness: number;
  /** Procedural grate slots (dark drainage gaps). */
  grate: boolean;
}

export const FLOOR: Record<number, FloorLook> = {
  [Surface.ASPHALT]: {
    set: 'asphalt',
    tint: 0x2b2d31,
    contrast: 1,
    wet: 0.05,
    roughness: 0.92,
    wetRoughness: 0.06,
    wetDarken: 0.55,
    normalScale: 1,
    metalness: 0,
    grate: false,
  },
  [Surface.CONCRETE]: {
    set: 'concrete_floor',
    tint: 0x34373b,
    contrast: 0.9,
    wet: -0.12,
    roughness: 0.9,
    wetRoughness: 0.08,
    wetDarken: 0.6,
    normalScale: 0.9,
    metalness: 0,
    grate: false,
  },
  [Surface.GRATE]: {
    set: 'metal_floor',
    tint: 0x3a3835,
    contrast: 1,
    wet: -0.3,
    roughness: 0.7,
    wetRoughness: 0.18,
    wetDarken: 0.7,
    normalScale: 1,
    metalness: 0.6,
    grate: true,
  },
  [Surface.LINOLEUM]: {
    set: 'linoleum',
    tint: 0x3d4440,
    contrast: 0.8,
    wet: -0.45,
    roughness: 0.55,
    wetRoughness: 0.1,
    wetDarken: 0.75,
    normalScale: 0.6,
    metalness: 0,
    grate: false,
  },
  [Surface.FLOODED]: {
    set: 'concrete_floor',
    tint: 0x1d2124,
    contrast: 0.7,
    wet: 1.2,
    roughness: 0.8,
    wetRoughness: 0.02,
    wetDarken: 0.35,
    normalScale: 0.5,
    metalness: 0,
    grate: false,
  },
  [Surface.PLYWOOD]: {
    // Boards of the simulation are drawn as cold slabs: no picture of wood is left.
    set: 'concrete_floor',
    tint: 0x3a3d40,
    contrast: 0.9,
    wet: -0.5,
    roughness: 0.85,
    wetRoughness: 0.2,
    wetDarken: 0.7,
    normalScale: 0.8,
    metalness: 0,
    grate: false,
  },
};

/** Water on the floor. */
export const WATER = {
  puddleFrequency: 0.19,
  puddleRim: 0.12,
  rippleDensity: 1.6,
  rippleSpeed: 0.9,
  rippleStrength: 0.35,
  /** Big slow swell on flooded floors. */
  swellFrequency: 0.55,
  swellSpeed: 0.25,
  swellStrength: 0.06,
} as const;

/** Paint left on the floor by kills and spills. */
export const PAINT = {
  /** Texels per metre, the same on every level size. The shader draws the outline, so this sets shape only. */
  texelsPerMetre: { minimal: 6, low: 8, mid: 12, high: 16, ultra: 16 } satisfies Record<TierName, number>,
  /** Splashes landed per frame; later ones wait a frame. */
  throwsPerFrame: 5,
  uploadBytesPerFrame: 4 * 1024 * 1024,
  /** Colours by Paint id (index), sRGB. Index 0 unused. */
  colors: [0x000000, 0x18e0d0, 0xd1123f, 0xa5884f, 0xc08a40, 0xe8ecef, 0x9aa1a6, 0x07060a],
  /** Self-light as a share of the pigment: red, ochre and amber stay paint, cyan keeps a faint charge. */
  glow: { warm: 0.05, cold: 0.3 },
  roughness: { wet: 0.34, damp: 0.74, dry: 0.86 },
  /** Seconds of simulation until paint is dry. */
  drySeconds: 18,
  /** Width of the thick rim (metres) and its shade. */
  rim: 0.05,
  rimShade: 0.55,
  /** How far the outline follows the scrape hairs (metres). */
  torn: 0.07,
  /** Height of the edge (metres, exaggerated for the light). */
  relief: 0.02,
  /** Size of one tile of the scrape grain (metres). */
  grainMetres: 3.4,
  /** Length of one dragged hair (metres). */
  hairMetres: 0.3,
} as const;

/** Walls. */
export const WALLS = {
  height: 2.6,
  tint: 0x3a3c40,
  contrast: 0.85,
  /** Darkening of the lowest metre (grime, splash-back). */
  grime: 0.55,
  /** Wet streaks running down from the top. */
  streaks: 0.35,
  topColor: 0x101318,
  edgeColor: 0x7a92ab,
  edgeWidth: 0.08,
  /** Line-of-sight fade tube (metres). */
  fadeInner: 1.4,
  fadeOuter: 3.2,
  /** Height of the focus point the camera looks at. */
  focusHeight: 1.0,
} as const;

/** Real point lights assigned to the level lights near the focus. */
export const LIGHT_POOL = {
  /** Metres of advantage an already assigned light keeps (hysteresis). */
  hysteresis: 2.5,
  /** Seconds for a slot to fade out or in when reassigned. */
  fade: 0.18,
  /** Multiplier from level intensity to PointLight intensity (punchy local pool, less room bleed). */
  intensityScale: 13,
  /** Multiplier on the level radius for the PointLight distance (tight containment inside rooms). */
  distanceScale: 0.85,
  decay: 2.3,
} as const;

/** Fake light: glow pools under fixtures and their reflection streaks on wet floor. */
export const GLOW = {
  poolScale: 0.75,
  poolGain: 0.1,
  /** Glow left under a light that also has a real light (0 hides the pool). */
  poolUnderReal: 0.3,
  /** Low enough that a red reflection never passes for an attack warning. */
  streakGain: 0.3,
  streakWidth: 1.25,
  streakLength: 4.8,
  /** Emissive multiplier of fixture glowing parts. */
  fixtureEmissive: 4.4,
} as const;

/** Rain and air. Counts per tier are in TIER. */
export const WEATHER = {
  /** Rain volume around the focus (metres). */
  rainRadius: 16,
  rainHeight: 9,
  rainSpeed: 15,
  rainLength: 0.45,
  rainWidth: 0.012,
  wind: { x: 1.6, z: 0.7 },
  rainColor: 0x9fb4cc,
  rainGain: 0.27,
  splashRadius: 11,
  splashSize: 0.32,
  splashRate: 2.6,
  splashGain: 0.55,
  moteGain: 0.9,
  steamGain: 0.16,
  litterColor: 0x1a1a1c,
} as const;

/** What each tier switches on. Low is the test tier: lean and deterministic. */
export interface TierLook {
  splashes: number;
  motes: number;
  steamVents: number;
  litter: number;
  /** Share of the loose parts on the floor that is drawn (litter/). */
  looseParts: number;
  reflectionStreaks: boolean;
  /** Second ripple layer and parallax-style relief on walls. */
  detail: boolean;
  /** Smaller terrain batches improve culling on low. Larger ones save draw calls on mid and up. */
  chunkTiles: number;
}

export const TIER: Record<TierName, TierLook> = {
  minimal: {
    splashes: 0,
    motes: 0,
    steamVents: 0,
    litter: 0,
    looseParts: 0,
    reflectionStreaks: false,
    detail: false,
    chunkTiles: 20,
  },
  low: {
    splashes: 160,
    motes: 90,
    steamVents: 4,
    litter: 0,
    looseParts: 0,
    reflectionStreaks: true,
    detail: false,
    chunkTiles: 28,
  },
  mid: {
    splashes: 280,
    motes: 90,
    steamVents: 6,
    litter: 32,
    looseParts: 0.6,
    reflectionStreaks: true,
    detail: true,
    chunkTiles: 64,
  },
  high: {
    splashes: 440,
    motes: 90,
    steamVents: 10,
    litter: 60,
    looseParts: 0.85,
    reflectionStreaks: true,
    detail: true,
    chunkTiles: 64,
  },
  ultra: {
    splashes: 580,
    motes: 90,
    steamVents: 12,
    litter: 84,
    looseParts: 1,
    reflectionStreaks: true,
    detail: true,
    chunkTiles: 64,
  },
};

/** Station landmarks. */
export const STATIONS = {
  exitClosed: 0xffb347,
  exitOpen: 0x18e0d0,
  beacon: 0xffa020,
} as const;
