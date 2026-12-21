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
}
