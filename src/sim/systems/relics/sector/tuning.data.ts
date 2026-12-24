/** Numbers of the relics of Sectors II to IV. Steps are 1/60 s, lengths metres. No logic here. */
export const SECTOR_RELIC_RULES = {
  acquittal: { againSteps: 180 },
  poles: { reach: 4, gap: 0.1, againSteps: 150 },
  valve: { reach: 4, againSteps: 90, buildup: 100 },
  reserve: { restSteps: 90, length: 6, halfWidth: 0.6, targets: 3, damageShare: 0.5 },
  accord: { targets: 3, windowSteps: 180, againSteps: 180 },
  allowance: { eraseRadius: 6, pushRadius: 4, push: 3 },
  /** `keepSteps`: how long the charge survives standing still. */
  course: { run: 8, keepSteps: 60, throw: 4, reach: 0.5 },
  /** `pulseSteps`: the mark is sent again before the last one has faded (18 steps). */
  escrow: { steps: 180, againSteps: 120, max: 2, radius: 0.7, pulseSteps: 15 },
} as const;
