/**
 * Typed Cross-Module Event Bus (`nanoevents@10.0.0`).
 *
 * Strictly for presentation and debug messages (`level:built`, `stats:toggle`,
 * `debug:inspector*`). Simulation systems communicate via ECS traits and `sim.events`,
 * never through this bus.
 */
import { createNanoEvents, type DefaultEvents, type Emitter, type EventsMap } from 'nanoevents';
import type { LevelBuiltPayload } from '../shared/worldVocab';

export interface GameBusEvents {
  'level:built': (level: LevelBuiltPayload) => void;
  'combat:burst': (payload: { x: number; y: number; z: number; color: number; count?: number }) => void;
  'stats:toggle': () => void;
  /** Debug view: attach (true) or detach (false) the three.js Inspector. */
  'debug:inspector': (on: boolean) => void;
  /** Debug view asks for the inspector state; answered with `debug:inspector-state`. */
  'debug:inspector-query': () => void;
  'debug:inspector-state': (state: InspectorState) => void;
  /** Debug view asks for the landmark and light walls of the level; answered with one line each. */
  'debug:landmarks-query': () => void;
  'debug:landmarks': (lines: readonly string[]) => void;
  /** Debug view asks what the graphics card holds; answered with `debug:memory`. */
  'debug:memory-query': () => void;
  'debug:memory': (report: GpuMemoryReport) => void;
  /** Story lines shown on the current conversation page. */
  'story:lines': (lines: readonly { readonly speaker: string; readonly line: string }[]) => void;
}

/** What one pass or scene holds on the graphics card. */
export interface GpuMemoryRow {
  creator: string;
  count: number;
  textureBytes: number;
  bufferBytes: number;
}

export interface GpuMemoryReport {
  /** Largest first. */
  rows: readonly GpuMemoryRow[];
  bytes: number;
}

export interface InspectorState {
  available: boolean;
  attached: boolean;
  message: string;
}

export const gameBus = createNanoEvents<GameBusEvents>();

/** Creates an isolated nanoevents emitter (used by the Library Lab). */
export function createDebugBus<Events extends EventsMap = DefaultEvents>(): Emitter<Events> {
  return createNanoEvents<Events>();
}
