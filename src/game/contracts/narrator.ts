import type { SimEvent } from '../../sim/events';
import type { StationKind } from '../../sim/level/schema';
import type { Sim } from '../../sim/sim';

export interface StoryDialogState {
  lines: readonly { speaker: string; line: string }[];
  choices: readonly { index: number; text: string }[];
}

/** Story side: reads events, returns lines to show. Never writes to the simulation. */
export interface Narrator {
  /** Called once per rendered frame with the events since the last call. */
  update(sim: Sim, events: readonly SimEvent[]): readonly { speaker: string; line: string }[];
  /** Lines a station says when the player walks up and opens it. */
  greet(sim: Sim, station: StationKind): readonly { speaker: string; line: string }[];
  /** Active interactive chapter conversation, or null. */
  conversation?(): StoryDialogState | null;
  /** Picks a choice in the active conversation. */
  choose?(index: number): void;
  /** Reached ending id: '' | 'quiet' | 'courtesy' | 'audit' | 'renewal'. */
  ending?(): string;
  /** Next echo lines during the Act IV Collapse. */
  collapse?(): readonly { speaker: string; line: string }[];
  /** 0..1 share of interface decay that comes from story progress. */
  decay(): number;
  /** Serialized story state for saving, or null when nothing changed. */
  save(): string | null;
}
