import { createActor, setup } from 'xstate';
import { markUsed } from '../../engine/libraryRegistry';
import type { HudFlowName } from './index';

/** App flow. The xstate actor is the single owner of "which screen are we on". */
export type FlowEvent =
  | { type: 'START' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'DIED' }
  | { type: 'RESPAWN' }
  | { type: 'TITLE' };

const machine = setup({ types: { events: {} as FlowEvent } }).createMachine({
  id: 'flow',
  initial: 'title',
  states: {
    title: { on: { START: 'playing' } },
    playing: { on: { PAUSE: 'paused', DIED: 'dead', TITLE: 'title' } },
    paused: { on: { RESUME: 'playing', TITLE: 'title', DIED: 'dead' } },
    dead: { on: { RESPAWN: 'playing', TITLE: 'title' } },
  },
});

export interface Flow {
  readonly state: HudFlowName;
  send(event: FlowEvent): void;
  subscribe(listener: (state: HudFlowName) => void): () => void;
}

export function createFlow(startPlaying: boolean): Flow {
  markUsed('xstate');
  const actor = createActor(machine);
  actor.start();
  if (startPlaying) actor.send({ type: 'START' });
  return {
    get state() {
      return actor.getSnapshot().value as HudFlowName;
    },
    send: (event) => actor.send(event),
    subscribe(listener) {
      const sub = actor.subscribe((snap) => listener(snap.value as HudFlowName));
      return () => sub.unsubscribe();
    },
  };
}
