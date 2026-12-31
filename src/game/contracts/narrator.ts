import type { StationKind } from '../../sim/level';
import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';

export interface StoryDialogState {
  lines: readonly { speaker: string; line: string; sfx?: string; mood?: string }[];
  choices: readonly { index: number; text: string }[];
  /** Grows when the player comes back to a talk that was closed before its last answer. */
  asked?: number;
}

/** What the gate into the last map asks of the story. */
export interface FinaleFacts {
  readonly chapter15Told: boolean;
  /** 0..100, with the part that comes from playing on: the value chapter 15 checks. */
  readonly knowledge: number;
  readonly chapter16Told: boolean;
  /** What the player answered at the pivot of chapter 16, or null before that. */
  readonly pivot?: 'raise' | 'refuse' | null;
  /** The Pale Sovereign has stood up once, so its first speech is over. */
  readonly sovereignRisen: boolean;
  /** Any ending, refusals included. */
  readonly endingReached: boolean;
}

/** Story side: reads events, returns lines to show. Never writes to the simulation. */
export interface Narrator {
  /** Called once per rendered frame with the events since the last call. */
  update(
    sim: Sim,
    events: readonly SimEvent[],
  ): readonly { speaker: string; line: string; sfx?: string; mood?: string }[];
  /** Lines a station says when the player walks up and opens it. */
  greet(
    sim: Sim,
    station: StationKind,
    knotOverride?: string,
  ): readonly { speaker: string; line: string; sfx?: string; mood?: string }[];
  /** Active interactive chapter conversation, or null. */
  conversation?(): StoryDialogState | null;
  /** Shows a talk again that was closed at this station before its last answer. False if none waits here. */
  resume?(station: StationKind): boolean;
  /** Picks a choice in the active conversation. */
  choose?(index: number): void;
  consumeFactionDeltas?(): { readonly complianceDelta: number; readonly frictionDelta: number };
  /** Visit counts belong to this character's running Ink director. */
  visitCount?(path: string): number;
  /** Reached ending id: '' | 'quiet' | 'courtesy' | 'audit' | 'renewal'. */
  ending?(): string;
  finaleFacts?(): FinaleFacts;
  readyStation?(sim: Sim, skip?: ReadonlySet<StationKind>): StationKind | undefined;
  /** Next echo lines during the finale collapse. */
  collapse?(): readonly { speaker: string; line: string; sfx?: string; mood?: string }[];
  /** 0..1 share of interface decay that comes from story progress. */
  decay(): number;
  /** Serialized story state for saving, or null when nothing changed. */
  save(): string | null;
}
