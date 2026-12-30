/** What the HUD knows about the chassis trials of the Proving Bay. */
import type { TrialBeat, TrialId } from '../../sim/world/provingTrials.data';

export type TrialHudPhase =
  /** No trial runs; the console offers one. */
  | 'off'
  | 'waiting'
  | 'demo'
  | 'live'
  | 'cleared'
  /** The hero is out of the bay and the trial is about to end. */
  | 'outside'
  /** Just over, shown for a moment. */
  | 'done'
  | 'left';

export interface TrialHudState {
  /** The active chassis; its trial is the one on offer. */
  readonly id: TrialId;
  readonly phase: TrialHudPhase;
  readonly finished: readonly TrialId[];
  /** Counted from 1. */
  readonly room: number;
  readonly rooms: number;
  /** Finished rounds of this room. */
  readonly rounds: number;
  readonly roundsNeeded: number;
  readonly beat: TrialBeat['do'];
  /** 3, 2, 1 while a mark fills; 0 without one. Stands in for the sound. */
  readonly incoming: 0 | 1 | 2 | 3;
  /** Tenths of the hold. */
  readonly held: number;
  readonly retries: number;
}
