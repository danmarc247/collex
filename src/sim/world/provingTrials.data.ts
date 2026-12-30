/**
 * The chassis trials of the Proving Bay in Outpost-04: three rooms per chassis on the floor of the bay.
 * Positions are metres from the centre of the bay, where the target stands. Times are steps of 1/60 s.
 * Why each room is as it is: `design.md` of the change `proving-bay-trials`.
 */
import type { ProvingVec2 } from './provingModes.data';

export const TRIAL_IDS = ['vanguard_breacher', 'arc_technician', 'optic_marksman'] as const;
/** A trial belongs to a chassis and carries its id. */
export type TrialId = (typeof TRIAL_IDS)[number];

const DEG = Math.PI / 180;
const CIRCLE = Math.PI * 2;

/** A marked strike. The mark shows from `at` in the cycle; after `warn` steps it hits once. */
export interface TrialStrike extends ProvingVec2 {
  readonly at: number;
  readonly warn: number;
  readonly range: number;
  /** Full angle; a whole turn is a circle. */
  readonly arc: number;
  /** Direction of a cone: 0 is south (`+z`), a quarter turn is east (`+x`). */
  readonly angle: number;
}

/** One thing to do. `within` counts from the beat before; too late starts the round again. */
export type TrialBeat =
  | { readonly do: 'dodge' }
  | { readonly do: 'skill' }
  | { readonly do: 'weapon'; readonly within: number; readonly inRing?: true }
  | { readonly do: 'hold'; readonly steps: number; readonly ring?: number };

export interface TrialRoom {
  readonly id: string;
  /** Length of the repeating pattern of strikes. */
  readonly cycle: number;
  readonly strikes: readonly TrialStrike[];
  /** Places to hold. A beat without a `ring` uses the one with the number of the round. */
  readonly rings?: readonly ProvingVec2[];
  readonly beats: readonly TrialBeat[];
  readonly rounds: number;
}

export interface ProvingTrial {
  readonly id: TrialId;
  readonly rooms: readonly TrialRoom[];
}

export const TRIAL_RULES = {
  /** Share of the training health one strike takes, whatever is worn. */
  hitShare: 0.5,
  /** Pause after a finished room. */
  clearedSteps: 60,
  /** How long and how far the hero may be out of the bay before the trial ends. */
  outsideSteps: 180,
  outsideMetres: 6,
  /** Radius of the start ring and of the rings to hold. */
  startRadius: 1,
  ringRadius: 0.8,
  /** The mark flashes this long after it struck. */
  flashSteps: 8,
} as const;

/** Where a trial begins; also the pad of the first Breacher room. */
export const TRIAL_START_RING: ProvingVec2 = Object.freeze({ x: -2.2, z: 1.2 });

const circle = (at: number, warn: number, x: number, z: number, range: number): TrialStrike => ({
  at,
  warn,
  x,
  z,
  range,
  arc: CIRCLE,
  angle: 0,
});

const cone = (
  at: number,
  warn: number,
  { x, z }: ProvingVec2,
  range: number,
  arc: number,
  angle: number,
): TrialStrike => ({ at, warn, x, z, range, arc: arc * DEG, angle: angle * DEG });

const TARGET: ProvingVec2 = { x: 0, z: 0 };
/** The point the three cones of the second Marksman room turn round. */
const HUB: ProvingVec2 = { x: -1.7, z: 0.6 };
const corner = (angle: number): ProvingVec2 => ({
  x: HUB.x + 1.7 * Math.sin(angle * DEG),
  z: HUB.z + 1.7 * Math.cos(angle * DEG),
});

export const PROVING_TRIALS: Readonly<Record<TrialId, ProvingTrial>> = {
  vanguard_breacher: {
    id: 'vanguard_breacher',
    rooms: [
      {
        id: 'on_the_beat',
        cycle: 150,
        strikes: [circle(40, 72, TRIAL_START_RING.x, TRIAL_START_RING.z, 1.8)],
        beats: [{ do: 'dodge' }],
        rounds: 2,
      },
      {
        id: 'both_sides',
        cycle: 210,
        strikes: [circle(30, 60, -2.6, -1, 1.6), circle(110, 60, -0.6, 2.4, 1.6)],
        beats: [{ do: 'dodge' }],
        rounds: 4,
      },
      {
        id: 'answer_it',
        cycle: 210,
        strikes: [circle(30, 54, TARGET.x, TARGET.z, 2.4)],
        beats: [{ do: 'dodge' }, { do: 'weapon', within: 130 }],
        rounds: 3,
      },
    ],
  },
  arc_technician: {
    id: 'arc_technician',
    rooms: [
      {
        id: 'cast_then_strike',
        cycle: 280,
        strikes: [circle(120, 78, TARGET.x, TARGET.z, 2.2)],
        beats: [{ do: 'skill' }, { do: 'weapon', within: 150 }],
        rounds: 2,
      },
      {
        id: 'three_count',
        cycle: 240,
        strikes: [cone(30, 66, TARGET, 3.2, 90, -25), cone(130, 66, TARGET, 3.2, 90, -115)],
        beats: [{ do: 'skill' }, { do: 'weapon', within: 120 }, { do: 'weapon', within: 120 }],
        rounds: 2,
      },
      {
        id: 'full_circuit',
        cycle: 220,
        strikes: [circle(40, 60, TARGET.x, TARGET.z, 2.4)],
        beats: [{ do: 'skill' }, { do: 'weapon', within: 150 }, { do: 'dodge' }],
        rounds: 2,
      },
    ],
  },
  optic_marksman: {
    id: 'optic_marksman',
    rooms: [
      {
        id: 'pick_your_spot',
        cycle: 260,
        strikes: [circle(30, 78, -1, 2.6, 1.5), circle(140, 78, -2.9, -1.6, 1.5)],
        rings: [
          { x: -2.9, z: -1.6 },
          { x: -1, z: 2.6 },
        ],
        beats: [
          { do: 'hold', steps: 120, ring: 0 },
          { do: 'hold', steps: 120, ring: 1 },
        ],
        rounds: 1,
      },
      {
        id: 'three_corners',
        cycle: 250,
        strikes: [
          cone(20, 66, HUB, 3.6, 110, 0),
          cone(95, 66, HUB, 3.6, 110, 120),
          cone(170, 66, HUB, 3.6, 110, 240),
        ],
        rings: [corner(0), corner(120), corner(240)],
        beats: [
          { do: 'hold', steps: 75, ring: 0 },
          { do: 'hold', steps: 75, ring: 1 },
          { do: 'hold', steps: 75, ring: 2 },
          { do: 'hold', steps: 75, ring: 0 },
        ],
        rounds: 1,
      },
      {
        id: 'hold_then_fire',
        cycle: 270,
        strikes: [
          circle(30, 54, -1.5, 0, 1.1),
          circle(120, 54, 0, 1.5, 1.1),
          circle(210, 54, -1.1, -1.1, 1.1),
        ],
        rings: [
          { x: -1.5, z: 0 },
          { x: 0, z: 1.5 },
          { x: -1.1, z: -1.1 },
        ],
        beats: [
          { do: 'hold', steps: 45 },
          { do: 'weapon', within: 120, inRing: true },
        ],
        rounds: 3,
      },
    ],
  },
};
