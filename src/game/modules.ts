import type { AudioEngine } from '../engine/audio/api';
import type { SimEvent } from '../sim/events';
import type { StationKind } from '../sim/level/schema';
import type { Sim } from '../sim/sim';
import type { View, ViewContext } from './view/types';

/** Builds a view for the current level. May load assets first. */
export type ViewFactory = (ctx: ViewContext, sim: Sim) => View | Promise<View>;

/** One line the story says. `card` is the text of a chapter title card (the line itself is its note). */
export interface NarratorLine {
  speaker: string;
  line: string;
  card?: string;
  sfx?: string;
}

export interface NarratorConversation {
  lines: readonly { speaker: string; line: string }[];
  choices: readonly { index: number; text: string }[];
}

/** Story side: reads events, returns lines to show. Never writes to the simulation. */
export interface Narrator {
  /** Called once per rendered frame with the events since the last call. */
  update(sim: Sim, events: readonly SimEvent[]): readonly NarratorLine[];
  /** Lines a station says when the player walks up and opens it. */
  greet(sim: Sim, station: StationKind): readonly NarratorLine[];
  /** The open conversation with choices, or null. Same object until it changes. */
  conversation(): NarratorConversation | null;
  /** Picks a choice by its story index; with no choices left, closes the conversation. */
  choose(index: number): void;
  /** 0..1 share of interface decay that comes from story progress. */
  decay(): number;
  /** Serialized story state for saving, or null when nothing changed. */
  save(): string | null;
  /**
   * The next echo line of the Collapse (one per call, coloured by the ending). Empty before an
   * ending is set and after the obedient ending. The Collapse timeline decides when to call it.
   */
  echo?(): readonly NarratorLine[];
  /** True once the story lets the gate offer Hangar-00 (the finale stage). */
  finaleOpen?(): boolean;
}

/**
 * Everything the game loop plugs in. Each entry can be swapped or left out: the loop runs
 * (silently and invisibly) with an empty set, which is what the loop's own tests use.
 */
export interface GameModules {
  views: ViewFactory[];
  audio: AudioEngine | null;
  narrator: Narrator | null;
}

export const NO_MODULES: GameModules = { views: [], audio: null, narrator: null };
