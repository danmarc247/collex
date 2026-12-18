export type TierName = 'low' | 'mid' | 'high';

/** What a device tier switches. Budgets per tier are in GAME.md, Quality bar, Performance. */
export interface Quality {
  tier: TierName;
  /** Multiplier on devicePixelRatio (capped at 2). */
  resolutionScale: number;
  shadowMapSize: number;
  /** Size of the pool of real point lights assigned to the nearest level lights. */
  pointLights: number;
  /** Rain streak instances. */
  rainStreaks: number;
  bloom: boolean;
  /** Ground-truth ambient occlusion from the depth buffer. */
  ao: boolean;
  /** Depth of field focused on the player: a miniature, tilt-shift look. */
  dof: boolean;
  /** Lens ghosts from bright lights, built from the bloom buffer. */
  flares: boolean;
  /** Film grain. Off in test mode: it is animated by wall-clock time. */
  grain: boolean;
  /** Fast approximate anti-aliasing as the last step. */
  fxaa: boolean;
  /** Max skinned characters drawn with shadows. */
  shadowCasters: number;
}

export const QUALITY: Record<TierName, Quality> = {
  low: {
    tier: 'low',
    resolutionScale: 0.6,
    shadowMapSize: 512,
    pointLights: 4,
    rainStreaks: 600,
    bloom: false,
    ao: false,
    dof: false,
    flares: false,
    grain: false,
    fxaa: false,
    shadowCasters: 6,
  },
  mid: {
    tier: 'mid',
    resolutionScale: 1,
    shadowMapSize: 1024,
    pointLights: 8,
    rainStreaks: 1500,
    bloom: true,
    ao: true,
    dof: false,
    flares: false,
    grain: true,
    fxaa: true,
    shadowCasters: 16,
  },
  high: {
    tier: 'high',
    resolutionScale: 1,
    shadowMapSize: 2048,
    pointLights: 12,
    rainStreaks: 3000,
    bloom: true,
    ao: true,
    dof: true,
    flares: true,
    grain: true,
    fxaa: true,
    shadowCasters: 40,
  },
};

/** Test runs use a fixed small tier so goldens do not depend on the machine. */
export function pickTier(testMode: boolean, override: 'auto' | TierName, hasWebGPU: boolean): Quality {
  if (testMode) return QUALITY.low;
  if (override !== 'auto') return QUALITY[override];
  return hasWebGPU ? QUALITY.high : QUALITY.mid;
}
