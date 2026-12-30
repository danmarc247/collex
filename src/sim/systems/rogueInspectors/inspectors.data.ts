/** Names and numbers of the rogue inspectors. */
import { type InspectorChallenge, type InspectorTechnique, QUICK_STEPS } from './types';

/** Struck off the Directorate's rolls. They kept the badge and go on inspecting. */
export const INSPECTOR_NAMES: Readonly<Record<InspectorTechnique, readonly string[]>> = {
  volley: ['HALDEN TACK', 'MIRELA STAPLEFORD', 'OSRIC PLUMB'],
  barrage: ['EDDA ROUNDEL', 'TOBIN CALIPER', 'SUNNIVA GAUGE'],
  leap: ['CASIMIR OVERSTEP', 'PETRA HURDLE', 'LORNE SKIPTON'],
};

export const CHALLENGE_OF: Readonly<Record<InspectorTechnique, InspectorChallenge>> = {
  volley: 'untouched',
  barrage: 'quick',
  leap: 'dry',
};

export const INSPECTOR = {
  /** Share of the replays that hold a rival. */
  chance: 0.5,
  /** The warning comes within this many metres of walking, twice as far as an enemy notices the player. */
  warnWalk: 20,
  /** Shortest time from the warning to the first use of the technique. */
  graceSteps: 90,
  /** Shortest pause between two uses. */
  restSteps: 200,
  quickSteps: QUICK_STEPS,
  /** The barrage starts within this range (m). */
  barrageRange: 13,
  /** Reach and leap of the landing, as the hounds of Sector V have them. */
  landingRadius: 1.1,
  leapSteps: 8,
} as const;
