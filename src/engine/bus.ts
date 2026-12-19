/**
 * Typed Cross-Module Event Bus (`nanoevents@10.0.0`).
 *
 * Connects decoupled pluggable modules (physics, pathfinding, particles, atmosphere,
 * VRM avatars, audio, HUD, and Vite HMR hot-swap) without tight coupling.
 */
import { createNanoEvents } from 'nanoevents';
import type { Level } from '../sim/level/schema';

export interface GameBusEvents {
  'level:built': (level: Level) => void;
  'combat:burst': (payload: { x: number; y: number; z: number; color: number; count?: number }) => void;
  'stats:toggle': () => void;
  'module:hotswap': (name: string) => void;
  /** Debug view: attach (true) or detach (false) the three.js Inspector. */
  'debug:inspector': (on: boolean) => void;
  /** Debug view asks for the inspector state; answered with `debug:inspector-state`. */
  'debug:inspector-query': () => void;
  'debug:inspector-state': (state: InspectorState) => void;
}

export interface InspectorState {
  available: boolean;
  attached: boolean;
  message: string;
}

export const gameBus = createNanoEvents<GameBusEvents>();
