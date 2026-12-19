import { createActor, setup } from 'xstate';
import { markUsed } from '../engine/libraryRegistry';
import type { FlowName } from './hud/state';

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
  readonly state: FlowName;
  send(event: FlowEvent): void;
  subscribe(listener: (state: FlowName) => void): () => void;
}

export function createFlow(startPlaying: boolean): Flow {
  markUsed('xstate');
  const actor = createActor(machine);
  actor.start();
  if (startPlaying) actor.send({ type: 'START' });
  return {
    get state() {
      return actor.getSnapshot().value as FlowName;
    },
    send: (event) => actor.send(event),
    subscribe(listener) {
      const sub = actor.subscribe((snap) => listener(snap.value as FlowName));
      return () => sub.unsubscribe();
    },
  };
}
