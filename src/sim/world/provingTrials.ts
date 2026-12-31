/** State of a running chassis trial. Part of the bay, never saved. */

import type { ProvingMode } from './provingModes.data';
import type { TrialId } from './provingTrials.data';

/** What the hero really has. Put back when the trial ends (`trials/loan.ts`). */
export interface TrialLoan {
  hp: number;
  energy: number;
  stimCooldown: number;
  stimSteps: number;
  stimPerStep: number;
}

export type TrialPhase =
  /** Started at the console; begins in the start ring. */
  | 'waiting'
  /** The first cycle of a room: shown, harmless, not counted. */
  | 'demo'
  | 'live'
  /** The pause after a finished room. */
  | 'cleared';

export interface TrialState {
  readonly id: TrialId;
  phase: TrialPhase;
  /** Index of the room; the ones before it are done. */
  room: number;
  /** Place in the cycle of strikes, or steps since the room was finished. */
  t: number;
  round: number;
  beat: number;
  /** Steps held in the ring of this beat. */
  held: number;
  /** Steps since the last finished beat. */
  since: number;
  /** Failed attempts at this room. */
  retries: number;
  /** Per strike of the room: steps since the hero was last inside its mark. */
  sinceInside: number[];
  /** Steps out of the bay in one go. */
  outside: number;
  /** Null while waiting. */
  loan: TrialLoan | null;
  /** The target setup to put back. */
  readonly modeBefore: ProvingMode;
}

export interface TrialMark {
  readonly shape: 'circle' | 'cone';
  readonly x: number;
  readonly z: number;
  readonly angle: number;
  readonly arc: number;
  readonly range: number;
  /** 0 to 1 over the warning. */
  readonly fill: number;
  /** Steps until it strikes; 0 or less while it flashes. */
  readonly left: number;
}
