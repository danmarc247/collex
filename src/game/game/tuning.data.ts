/** Tuning of the loop and of screen feedback. Simulation rules live in src/sim. */
export const GAME = {
  /** Most simulation steps run in one rendered frame; more than this and time is dropped. */
  maxStepsPerFrame: 3,
  /** Seconds of fade when a level is swapped. */
  fade: 0.35,
  /** Seconds between automatic saves. */
  autosave: 12,
  /** Enemies awake within this many metres count toward the combat mix. */
  combatRange: 14,
  /** Share of interface decay that Friction alone can reach. */
  frictionDecay: 0.6,
} as const;
