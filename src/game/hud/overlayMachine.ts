/**
 * Stately XState v5 (`xstate@5.33.5`) HUD Overlay State Machine.
 *
 * Single source of truth for mutually exclusive HUD modal overlays (`none`, `inventory`,
 * `settings`, `worldMap`, `debug`), preventing overlapping modal states and guaranteeing
 * deterministic Escape/flow-change dismissal.
 */
import { createActor, setup } from 'xstate';
import { markUsed } from '../../engine/libraryRegistry';

export type OverlayState = 'none' | 'inventory' | 'settings' | 'worldMap' | 'debug';

export type OverlayEvent =
  | { type: 'TOGGLE_INVENTORY'; open?: boolean }
  | { type: 'TOGGLE_SETTINGS'; open?: boolean }
  | { type: 'TOGGLE_WORLD_MAP'; open?: boolean }
  | { type: 'TOGGLE_DEBUG'; open?: boolean }
  | { type: 'CLOSE' }
  | { type: 'FLOW_LEFT_PLAY' };

const overlayMachine = setup({
  types: { events: {} as OverlayEvent },
}).createMachine({
  id: 'hudOverlay',
  initial: 'none',
  states: {
    none: {
      on: {
        TOGGLE_INVENTORY: { guard: ({ event }) => event.open !== false, target: 'inventory' },
        TOGGLE_SETTINGS: { guard: ({ event }) => event.open !== false, target: 'settings' },
        TOGGLE_WORLD_MAP: { guard: ({ event }) => event.open !== false, target: 'worldMap' },
        TOGGLE_DEBUG: { guard: ({ event }) => event.open !== false, target: 'debug' },
      },
    },
    inventory: {
      on: {
        TOGGLE_INVENTORY: { guard: ({ event }) => event.open !== true, target: 'none' },
        TOGGLE_DEBUG: { guard: ({ event }) => event.open !== false, target: 'debug' },
        CLOSE: 'none',
        FLOW_LEFT_PLAY: 'none',
      },
    },
    settings: {
      on: {
        TOGGLE_SETTINGS: { guard: ({ event }) => event.open !== true, target: 'none' },
        TOGGLE_DEBUG: { guard: ({ event }) => event.open !== false, target: 'debug' },
        CLOSE: 'none',
      },
    },
    worldMap: {
      on: {
        TOGGLE_WORLD_MAP: { guard: ({ event }) => event.open !== true, target: 'none' },
        TOGGLE_DEBUG: { guard: ({ event }) => event.open !== false, target: 'debug' },
        CLOSE: 'none',
        FLOW_LEFT_PLAY: 'none',
      },
    },
    debug: {
      on: {
        TOGGLE_DEBUG: { guard: ({ event }) => event.open !== true, target: 'none' },
        CLOSE: 'none',
      },
    },
  },
});

export interface OverlayController {
  readonly state: OverlayState;
  send(event: OverlayEvent): void;
  subscribe(listener: (state: OverlayState) => void): () => void;
  dispose(): void;
}

export function createOverlayController(): OverlayController {
  markUsed('xstate');
  const actor = createActor(overlayMachine);
  actor.start();
  return {
    get state() {
      return actor.getSnapshot().value as OverlayState;
    },
    send: (event) => actor.send(event),
    subscribe(listener) {
      const sub = actor.subscribe((snap) => listener(snap.value as OverlayState));
      return () => sub.unsubscribe();
    },
    dispose() {
      actor.stop();
    },
  };
}
