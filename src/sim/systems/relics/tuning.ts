/** Numbers of the relic and gem effects that act by behaviour. Steps are 1/60 s, lengths metres. */
export const RELIC_RULES = {
  /** The repeated swing comes this long after the third combo hit. */
  mirror: { delaySteps: 8, damageShare: 0.5 },
  blot: { reach: 1 },
  feedback: { targets: 4, keep: 0.5 },
  deadChannel: { stillSteps: 60, radius: 5, pull: 2, gap: 0.1 },
  line: { steps: 120, max: 4, pulseSteps: 20 },
  harness: { healthShare: 0.3, windowSteps: 60, blockSteps: 90, cooldownSteps: 600 },
  /** Static Debt on a relic: extra charge per enemy hit, with any weapon. */
  staticDebt: { perHit: 8 },
  secondTake: { decoySteps: 60, cooldownSteps: 240, burstRadius: 1.6 },
  /** Amber paint keeps an enemy from attacking for `steps`, then not again before `againSteps`. */
  sodium: { smearRadius: 0.6, steps: 45, againSteps: 180 },
} as const;
