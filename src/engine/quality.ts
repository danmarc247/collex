export type TierName = 'minimal' | 'low' | 'mid' | 'high' | 'ultra';

/** What a device tier switches (5 Detail Levels: minimal -> ultra, always defaulting to ultra). */
export interface Quality {
  tier: TierName;
  /** Multiplier on devicePixelRatio (capped at 1.25). */
  resolutionScale: number;
  shadowMapSize: number;
  /** Size of the pool of real point lights assigned to the nearest level lights. */
  pointLights: number;
  /** Rain streak instances. */
  rainStreaks: number;
  bloom: boolean;
  /** Ground-truth ambient occlusion from the depth buffer. */
  ao: boolean;
  /** Depth of field focused on the player. */
  dof: boolean;
  /** Lens ghosts from bright lights, built from the bloom buffer. */
  flares: boolean;
  /** Film grain. Off in test mode: it is animated by wall-clock time. */
  grain: boolean;
  /** Fast approximate anti-aliasing as the last step. */
  fxaa: boolean;
  /** Max skinned characters drawn with shadows. */
  shadowCasters: number;
  /** Characters on screen whose animation advances every frame; the rest advance every second frame. */
  crowdFull: number;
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
  },
  low: {
    tier: 'low',
    resolutionScale: 0.8,
    shadowMapSize: 512,
    pointLights: 4,
    rainStreaks: 450,
    bloom: false,
    ao: false,
    dof: false,
    flares: false,
    grain: false,
    fxaa: false,
    shadowCasters: 6,
    crowdFull: 40,
  },
  mid: {
    tier: 'mid',
    resolutionScale: 0.85,
    shadowMapSize: 512,
    pointLights: 4,
    rainStreaks: 300,
    bloom: true,
    ao: false,
    dof: false,
    flares: false,
    grain: false,
    fxaa: false,
    shadowCasters: 4,
    crowdFull: 72,
  },
  high: {
    tier: 'high',
    resolutionScale: 0.95,
    shadowMapSize: 1024,
    pointLights: 5,
    rainStreaks: 450,
    bloom: true,
    ao: false,
    dof: false,
    flares: false,
    grain: false,
    fxaa: false,
    shadowCasters: 6,
    crowdFull: 128,
  },
  ultra: {
    tier: 'ultra',
    resolutionScale: 1,
    shadowMapSize: 1024,
    pointLights: 6,
    rainStreaks: 650,
    bloom: true,
    ao: false,
    dof: false,
    flares: false,
    grain: false,
    fxaa: false,
    shadowCasters: 8,
    crowdFull: 200,
  },
};

/** Test runs use a fixed small tier; players always start on Ultra High unless overridden in Options. */
export function pickTier(testMode: boolean, override: 'auto' | TierName, _hasWebGPU: boolean): Quality {
  if (testMode) return QUALITY.low;
  if (override !== 'auto') return QUALITY[override];
  return QUALITY.ultra;
}
