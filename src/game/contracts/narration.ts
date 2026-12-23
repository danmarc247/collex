import type { SimEvent } from '../../sim/events';
import type { StationKind } from '../../sim/level';
import type { Sim } from '../../sim/sim';
/** Single story or ambient bark line emitted by a narrator. */
export interface StoryDialogLine {
  readonly speaker: string;
  readonly line: string;
  readonly card?: string;
}

/** Player-selectable choice in an active story conversation. */
export interface StoryDialogChoice {
  readonly index: number;
  readonly text: string;
}

/** Read-only snapshot of an active interactive story conversation. */
export interface StoryDialogSnapshot {
  readonly lines: readonly StoryDialogLine[];
  readonly choices: readonly StoryDialogChoice[];
  /** The game waits for this answer. */
  readonly mustAnswer?: boolean;
}

/** Story module contract: observes simulation and events, emits lines, never writes to sim. */
export interface NarratorContract {
  /** Called once per rendered frame with the events since the last call. */
  update(sim: Sim, events: readonly SimEvent[]): readonly StoryDialogLine[];
  /** Lines a station says when the player walks up and opens it. */
  greet(sim: Sim, station: StationKind): readonly StoryDialogLine[];
  /** Active interactive chapter conversation, or null. */
  conversation?(): StoryDialogSnapshot | null;
  /** Picks a choice in the active conversation. */
  choose?(index: number): void;
  /** Reached ending id: '' | 'quiet' | 'courtesy' | 'audit' | 'renewal'. */
  ending?(): string;
  /** Next echo lines during the finale collapse. */
  collapse?(): readonly StoryDialogLine[];
  /** 0..1 share of interface decay that comes from story progress. */
  decay(): number;
  /** Serialized story state for saving, or null when nothing changed. */
  save(): string | null;
}
