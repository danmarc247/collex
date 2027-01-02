import type { HudFlowName } from './index';

/** App flow. The xstate actor is the single owner of "which screen are we on". */
export type FlowEvent =
  | { type: 'START' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'DIED' }
  | { type: 'RESPAWN' }
  | { type: 'TITLE' };

export interface Flow {
  readonly state: HudFlowName;
  send(event: FlowEvent): void;
  subscribe(listener: (state: HudFlowName) => void): () => void;
  dispose(): void;
}

export type FlowFactory = (startPlaying: boolean) => Flow;

let flowFactory: FlowFactory | null = null;

/** Registers the concrete flow factory from `src/game/flow.ts` without introducing a `game <-> game/hud` cycle. */
export function registerFlowFactory(factory: FlowFactory): void {
  flowFactory = factory;
}

/** Creates an isolated flow actor through the registered factory (used by Library Lab). */
export function createFlow(startPlaying: boolean): Flow {
  if (!flowFactory) {
    throw new Error('Flow factory has not been registered.');
  }
  return flowFactory(startPlaying);
}
