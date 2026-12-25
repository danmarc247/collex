/**
 * Stately XState v5 (`xstate@5.33.5`) HUD Overlay State Machine.
 *
 * Single source of truth for mutually exclusive HUD modal overlays
 * (`inventory`, `skillLoadout`, `station`, `localMap`, `worldMap`, `settings`, `guide`, `conversation`, `debug` and outpost services),
 * preventing overlapping modal states and guaranteeing deterministic Escape, backdrop-click,
 * and flow-change dismissal.
 */
import { createActor, setup } from 'xstate';
import { markUsed } from '../../engine/libraryRegistry';
import type { FlowName } from './state';

export const OUTPOST_PANELS = ['stash', 'bounty', 'telemetry', 'calibration'] as const;
export type OutpostPanelKind = (typeof OUTPOST_PANELS)[number];

export function isOutpostPanel(state: OverlayState): state is OutpostPanelKind {
  return OUTPOST_PANELS.some((kind) => kind === state);
}

export type OverlayKind =
  | 'inventory'
  | 'skillLoadout'
  | 'station'
  | 'localMap'
  | 'worldMap'
  | 'settings'
  | 'guide'
  | 'conversation'
  | 'debug'
  | OutpostPanelKind;

export type OverlayState = 'none' | OverlayKind;

export const OVERLAY_KINDS: readonly OverlayKind[] = [
  'inventory',
  'skillLoadout',
  'station',
  'localMap',
  'worldMap',
  'settings',
  'guide',
  ...OUTPOST_PANELS,
  'conversation',
  'debug',
] as const;

export const PERSISTENT_ACROSS_FLOW: readonly OverlayKind[] = ['settings', 'guide', 'debug'] as const;

const GAMEPLAY_BOUND_OVERLAYS = new Set<OverlayKind>(
  OVERLAY_KINDS.filter((kind) => !PERSISTENT_ACROSS_FLOW.includes(kind)),
);

export interface OverlayContext {
  returnFocusEl: HTMLElement | null;
  openedFrom: OverlayState | null;
}

type ToggleEventType =
  | 'TOGGLE_INVENTORY'
  | 'TOGGLE_SKILL_LOADOUT'
  | 'TOGGLE_STATION'
  | 'TOGGLE_LOCAL_MAP'
  | 'TOGGLE_WORLD_MAP'
  | 'TOGGLE_SETTINGS'
  | 'TOGGLE_GUIDE'
  | 'TOGGLE_CONVERSATION'
  | 'TOGGLE_STASH'
  | 'TOGGLE_BOUNTY'
  | 'TOGGLE_TELEMETRY'
  | 'TOGGLE_CALIBRATION'
  | 'TOGGLE_DEBUG';

const TOGGLE_EVENT_ENTRIES: readonly (readonly [OverlayKind, ToggleEventType])[] = [
  ['inventory', 'TOGGLE_INVENTORY'],
  ['skillLoadout', 'TOGGLE_SKILL_LOADOUT'],
  ['station', 'TOGGLE_STATION'],
  ['localMap', 'TOGGLE_LOCAL_MAP'],
  ['worldMap', 'TOGGLE_WORLD_MAP'],
  ['settings', 'TOGGLE_SETTINGS'],
  ['guide', 'TOGGLE_GUIDE'],
  ['conversation', 'TOGGLE_CONVERSATION'],
  ['stash', 'TOGGLE_STASH'],
  ['bounty', 'TOGGLE_BOUNTY'],
  ['telemetry', 'TOGGLE_TELEMETRY'],
  ['calibration', 'TOGGLE_CALIBRATION'],
  ['debug', 'TOGGLE_DEBUG'],
];

export type OverlayEvent =
  | {
      type: 'OPEN';
      overlay: OverlayKind;
      returnFocusEl?: HTMLElement | null;
      openedFrom?: OverlayState | null;
    }
  | {
      type: 'TOGGLE';
      overlay: OverlayKind;
      open?: boolean;
      returnFocusEl?: HTMLElement | null;
      openedFrom?: OverlayState | null;
    }
  | { type: 'TOGGLE_INVENTORY'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_SKILL_LOADOUT'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_STATION'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_LOCAL_MAP'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_WORLD_MAP'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_SETTINGS'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_GUIDE'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_CONVERSATION'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_DEBUG'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_STASH'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_BOUNTY'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_TELEMETRY'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'TOGGLE_CALIBRATION'; open?: boolean; returnFocusEl?: HTMLElement | null }
  | { type: 'CLOSE' }
  | { type: 'DISMISS' }
  | { type: 'ESCAPE' }
  | { type: 'BACKDROP_CLICK' }
  | { type: 'FLOW_LEFT_PLAY' };

const overlaySetup = setup({
  types: {
    context: {} as OverlayContext,
    events: {} as OverlayEvent,
  },
});

const clearContext = overlaySetup.assign({
  returnFocusEl: null,
  openedFrom: null,
});

function assignOpenContext(from: OverlayState) {
  return overlaySetup.assign(({ context, event }) => {
    const returnFocusEl =
      'returnFocusEl' in event && event.returnFocusEl !== undefined
        ? event.returnFocusEl
        : from === 'none'
          ? null
          : context.returnFocusEl;
    const openedFrom = 'openedFrom' in event && event.openedFrom !== undefined ? event.openedFrom : from;
    return { returnFocusEl, openedFrom };
  });
}

function buildStateNode(current: OverlayState) {
  const otherKinds = OVERLAY_KINDS.filter((kind) => kind !== current);
  const openTransitions = otherKinds.map((target) => ({
    guard: ({ event }: { event: Extract<OverlayEvent, { type: 'OPEN' }> }) => event.overlay === target,
    target,
    actions: assignOpenContext(current),
  }));
  const toggleTransitions = [
    ...(current === 'none'
      ? []
      : [
          {
            guard: ({ event }: { event: Extract<OverlayEvent, { type: 'TOGGLE' }> }) =>
              event.overlay === current && event.open !== true,
            target: 'none' as const,
            actions: clearContext,
          },
        ]),
    ...otherKinds.map((target) => ({
      guard: ({ event }: { event: Extract<OverlayEvent, { type: 'TOGGLE' }> }) =>
        event.overlay === target && event.open !== false,
      target,
      actions: assignOpenContext(current),
    })),
  ];

  const legacyToggleMap: Partial<
    Record<
      ToggleEventType,
      {
        guard: (args: { event: Extract<OverlayEvent, { type: ToggleEventType }> }) => boolean;
        target: OverlayState;
        actions: typeof clearContext | ReturnType<typeof assignOpenContext>;
      }
    >
  > = {};
  for (const [kind, eventType] of TOGGLE_EVENT_ENTRIES) {
    if (kind === current) {
      legacyToggleMap[eventType] = {
        guard: ({ event }) => event.open !== true,
        target: 'none',
        actions: clearContext,
      };
    } else {
      legacyToggleMap[eventType] = {
        guard: ({ event }) => event.open !== false,
        target: kind,
        actions: assignOpenContext(current),
      };
    }
  }

  const dismissTransition = { target: 'none' as const, actions: clearContext };

  return overlaySetup.createStateConfig({
    on: {
      ...legacyToggleMap,
      OPEN: openTransitions,
      TOGGLE: toggleTransitions,
      ...(current === 'none'
        ? {}
        : {
            CLOSE: dismissTransition,
            DISMISS: dismissTransition,
            ESCAPE: dismissTransition,
            BACKDROP_CLICK: dismissTransition,
            ...(GAMEPLAY_BOUND_OVERLAYS.has(current) ? { FLOW_LEFT_PLAY: dismissTransition } : {}),
          }),
    },
  });
}

const overlayMachine = overlaySetup.createMachine({
  id: 'hudOverlay',
  initial: 'none',
  context: {
    returnFocusEl: null,
    openedFrom: null,
  },
  states: {
    none: buildStateNode('none'),
    inventory: buildStateNode('inventory'),
    skillLoadout: buildStateNode('skillLoadout'),
    station: buildStateNode('station'),
    localMap: buildStateNode('localMap'),
    worldMap: buildStateNode('worldMap'),
    settings: buildStateNode('settings'),
    guide: buildStateNode('guide'),
    conversation: buildStateNode('conversation'),
    stash: buildStateNode('stash'),
    bounty: buildStateNode('bounty'),
    telemetry: buildStateNode('telemetry'),
    calibration: buildStateNode('calibration'),
    debug: buildStateNode('debug'),
  },
});

export interface OverlayInputCheck {
  overlay: OverlayState;
  flow: FlowName;
  collapseActive?: boolean;
  typing?: boolean;
}

/**
 * Pure parity helper matching `hud.capturesInput()`: returns true when any modal overlay is
 * active, `flow !== 'playing'`, a collapse sequence is active, or a text input has focus.
 */
export function capturesOverlayInput(check: OverlayInputCheck): boolean {
  return (
    check.flow !== 'playing' ||
    check.overlay !== 'none' ||
    Boolean(check.collapseActive) ||
    Boolean(check.typing)
  );
}

export interface OverlayController {
  readonly state: OverlayState;
  readonly context: OverlayContext;
  isOpen(kind?: OverlayKind): boolean;
  capturesInput(flow?: FlowName, opts?: { collapseActive?: boolean; typing?: boolean }): boolean;
  send(event: OverlayEvent): void;
  subscribe(listener: (state: OverlayState, context: OverlayContext) => void): () => void;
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
    get context() {
      return actor.getSnapshot().context;
    },
    isOpen(kind) {
      const current = actor.getSnapshot().value as OverlayState;
      return kind === undefined ? current !== 'none' : current === kind;
    },
    capturesInput(flow = 'playing', opts) {
      return capturesOverlayInput({
        overlay: actor.getSnapshot().value as OverlayState,
        flow,
        collapseActive: opts?.collapseActive,
        typing: opts?.typing,
      });
    },
    send: (event) => actor.send(event),
    subscribe(listener) {
      const sub = actor.subscribe((snap) => listener(snap.value as OverlayState, snap.context));
      return () => sub.unsubscribe();
    },
    dispose() {
      actor.stop();
    },
  };
}
