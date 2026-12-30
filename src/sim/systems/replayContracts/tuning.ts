/** Every number of the contracts, for the owner to turn. */
export const CONTRACT_TUNING = {
  /** Weight of a contract's reward target against everything else in its pool. */
  targetWeight: 2,
  /** Overpopulation: average pack size against an ordinary replay. */
  packFactor: 1.3,
  /** Hierarchy: share of the ordinary enemies that become elites. */
  eliteShare: 0.1,
  /** What one Alloy & Bolts and one Cipher Key are worth in Scrip: the press and the declassify recipe. */
  worthInScrip: { tape: 10, key: 75 },
  /** Blackout: weight of Lenses and Cues before doubling, next to the summed weight of the gear slots. */
  gemWeight: 6,
  slotWeight: 100,
} as const;
