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
  /** Max skinned characters drawn with shadows. */
  shadowCasters: number;
}

export const QUALITY: Record<TierName, Quality> = {
  low: { tier: 'low', resolutionScale: 0.6, shadowMapSize: 512, pointLights: 4, rainStreaks: 600, bloom: false, shadowCasters: 6 },
  mid: { tier: 'mid', resolutionScale: 1, shadowMapSize: 1024, pointLights: 8, rainStreaks: 1500, bloom: true, shadowCasters: 16 },
  high: { tier: 'high', resolutionScale: 1, shadowMapSize: 2048, pointLights: 12, rainStreaks: 3000, bloom: true, shadowCasters: 40 },
};

/** Test runs use a fixed small tier so goldens do not depend on the machine. */
export function pickTier(testMode: boolean, override: 'auto' | TierName, hasWebGPU: boolean): Quality {
  if (testMode) return QUALITY.low;
  if (override !== 'auto') return QUALITY[override];
  return hasWebGPU ? QUALITY.high : QUALITY.mid;
}
