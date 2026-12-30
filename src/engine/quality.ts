export type TierName = 'minimal' | 'low' | 'mid' | 'high' | 'ultra';

/** What a device tier switches (5 Detail Levels: minimal -> ultra; auto picks one per device, see autoTier). */
export interface Quality {
  tier: TierName;
  /** Multiplier on the capped device pixel ratio (see basePixelRatio). */
  resolutionScale: number;
  shadowMapSize: number;
  /** Size of the pool of real point lights assigned to the nearest level lights. */
  pointLights: number;
  /** Rain streak instances. */
  rainStreaks: number;
  bloom: boolean;
  /** Contact shade in the light of the materials (contactShade.ts). Drawn in pale Zones only. */
  ao: boolean;
  /** Depth of field focused on the player. */
  dof: boolean;
  /** Lens ghosts from bright lights, built from the bloom buffer. */
  flares: boolean;
  /** Film grain. Off in test mode: it is animated by wall-clock time. */
  grain: boolean;
  /** Fast approximate anti-aliasing as the last step (tiers without MSAA). */
  fxaa: boolean;
  /** Max skinned characters drawn with shadows. */
  shadowCasters: number;
  /** Characters on screen whose animation advances every frame; the rest advance every second frame. */
  crowdFull: number;
  /** MSAA samples of the scene pass: 0 (none) or 4. A tier runs MSAA or FXAA, never both. */
  msaaSamples: number;
  /** Highest device pixel ratio the tier renders at, before its resolution scale. */
  pixelRatioCap: number;
  /** Most device pixels a frame may have before the resolution scale (keeps 4K and 5K screens sane). */
  maxPixels: number;
  /** Frame target from GAME.md, Quality bar, Performance, in milliseconds. */
  frameBudgetMs: number;
}

export const QUALITY: Record<TierName, Quality> = {
  minimal: {
    tier: 'minimal',
    resolutionScale: 0.75,
    shadowMapSize: 512,
    pointLights: 2,
    rainStreaks: 0,
    bloom: false,
    ao: false,
    dof: false,
    flares: false,
    grain: false,
    fxaa: false,
    shadowCasters: 4,
    crowdFull: 24,
    msaaSamples: 0,
    pixelRatioCap: 1,
    maxPixels: 1_000_000,
    frameBudgetMs: 16.6,
  },
  low: {
    tier: 'low',
    resolutionScale: 0.8,
    shadowMapSize: 1024,
    pointLights: 4,
    rainStreaks: 450,
    bloom: false,
    ao: false,
    dof: false,
    flares: false,
    grain: false,
    fxaa: true,
    shadowCasters: 6,
    crowdFull: 40,
    msaaSamples: 0,
    pixelRatioCap: 1.25,
    maxPixels: 1_400_000,
    frameBudgetMs: 16.6,
  },
  mid: {
    tier: 'mid',
    resolutionScale: 0.85,
    shadowMapSize: 1024,
    pointLights: 4,
    rainStreaks: 300,
    bloom: true,
    ao: false,
    dof: false,
    flares: false,
    grain: false,
    fxaa: true,
    shadowCasters: 8,
    crowdFull: 72,
    msaaSamples: 0,
    pixelRatioCap: 1.5,
    maxPixels: 2_100_000,
    frameBudgetMs: 16.6,
  },
  high: {
    tier: 'high',
    resolutionScale: 0.95,
    shadowMapSize: 2048,
    pointLights: 5,
    rainStreaks: 450,
    bloom: true,
    ao: true,
    dof: false,
    flares: false,
    grain: false,
    fxaa: false,
    shadowCasters: 12,
    crowdFull: 128,
    msaaSamples: 4,
    pixelRatioCap: 1.75,
    maxPixels: 2_200_000,
    frameBudgetMs: 8.3,
  },
  ultra: {
    tier: 'ultra',
    resolutionScale: 1,
    shadowMapSize: 2048,
    pointLights: 6,
    rainStreaks: 650,
    bloom: true,
    ao: true,
    dof: false,
    flares: false,
    grain: false,
    fxaa: false,
    shadowCasters: 16,
    crowdFull: 200,
    msaaSamples: 4,
    pixelRatioCap: 1.75,
    maxPixels: 2_500_000,
    frameBudgetMs: 8.3,
  },
};

/**
 * What test runs render with: the low tier's content, but the frame of the golden baseline
 * (4x MSAA, no FXAA, pixel ratio capped only at 1.75). Screenshots and counts stay as they were.
 */
export const TEST_QUALITY: Quality = {
  ...QUALITY.low,
  fxaa: false,
  msaaSamples: 4,
  pixelRatioCap: 1.75,
  maxPixels: Number.POSITIVE_INFINITY,
};

/** What the game can know about the device at boot. Every field is optional except the backend. */
export interface DeviceInfo {
  backend: 'webgpu' | 'webgl2';
  /** navigator.deviceMemory in GB (Chromium only, capped at 8). */
  memoryGB?: number | undefined;
  /** navigator.hardwareConcurrency. */
  cores?: number | undefined;
}

const ORDER: readonly TierName[] = ['minimal', 'low', 'mid', 'high', 'ultra'];
const lower = (a: TierName, b: TierName): TierName => (ORDER.indexOf(a) < ORDER.indexOf(b) ? a : b);

/** The tier a device gets with the setting auto: ultra, lowered by each limit it shows. */
export function autoTier(d: DeviceInfo): TierName {
  let t: TierName = 'ultra';
  if (d.backend === 'webgl2') t = lower(t, 'mid');
  const mem = d.memoryGB;
  if (mem !== undefined && mem > 0) {
    if (mem <= 2) t = lower(t, 'low');
    else if (mem <= 4) t = lower(t, 'mid');
    else if (mem < 8) t = lower(t, 'high');
  }
  const cores = d.cores;
  if (cores !== undefined && cores > 0) {
    if (cores <= 2) t = lower(t, 'low');
    else if (cores <= 4) t = lower(t, 'mid');
    else if (cores < 8) t = lower(t, 'high');
  }
  return t;
}

/**
 * Tier choice: a tier named in the URL wins, then a test run gets TEST_QUALITY, then a tier
 * picked in the options; with the setting auto the device decides (autoTier).
 */
export function pickTier(
  testMode: boolean,
  override: 'auto' | TierName,
  device: DeviceInfo,
  urlTier: TierName | null = null,
): Quality {
  if (urlTier) return QUALITY[urlTier];
  if (testMode) return TEST_QUALITY;
  if (override !== 'auto') return QUALITY[override];
  return QUALITY[autoTier(device)];
}

/**
 * Base render pixel ratio of a tier for a canvas of cssW x cssH CSS pixels: the device pixel
 * ratio, capped by the tier and by its pixel budget, times the tier's resolution scale.
 */
export function basePixelRatio(q: Quality, dpr: number, cssW: number, cssH: number): number {
  const byPixels = Math.sqrt(q.maxPixels / Math.max(1, cssW * cssH));
  const ratio = Math.min(Math.max(dpr, 0.5), q.pixelRatioCap, Math.max(0.5, byPixels));
  return ratio * q.resolutionScale;
}
