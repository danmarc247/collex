import { describe, expect, it } from 'vitest';
import {
  capturesOverlayInput,
  createOverlayController,
  isGameplayBoundOverlay,
  isOverlayOpen,
  OVERLAY_KINDS,
  type OverlayEvent,
  type OverlayKind,
} from '../../../src/game/hud/overlayMachine';
import type { FlowName } from '../../../src/game/hud/state';

const TOGGLE_EVENT_BY_KIND: Record<
  OverlayKind,
  Extract<
    OverlayEvent['type'],
    | 'TOGGLE_INVENTORY'
    | 'TOGGLE_SKILL_LOADOUT'
    | 'TOGGLE_STATION'
    | 'TOGGLE_LOCAL_MAP'
    | 'TOGGLE_WORLD_MAP'
    | 'TOGGLE_SETTINGS'
    | 'TOGGLE_CONVERSATION'
    | 'TOGGLE_STASH'
    | 'TOGGLE_BOUNTY'
    | 'TOGGLE_TELEMETRY'
    | 'TOGGLE_CALIBRATION'
    | 'TOGGLE_DEBUG'
  >
> = {
  inventory: 'TOGGLE_INVENTORY',
  skillLoadout: 'TOGGLE_SKILL_LOADOUT',
  station: 'TOGGLE_STATION',
  localMap: 'TOGGLE_LOCAL_MAP',
  worldMap: 'TOGGLE_WORLD_MAP',
  settings: 'TOGGLE_SETTINGS',
  conversation: 'TOGGLE_CONVERSATION',
  stash: 'TOGGLE_STASH',
  bounty: 'TOGGLE_BOUNTY',
  telemetry: 'TOGGLE_TELEMETRY',
  calibration: 'TOGGLE_CALIBRATION',
  debug: 'TOGGLE_DEBUG',
};

const GAMEPLAY_BOUND: readonly OverlayKind[] = [
  'inventory',
  'skillLoadout',
  'station',
  'localMap',
  'worldMap',
  'stash',
  'bounty',
  'telemetry',
  'calibration',
  'conversation',
];

const PERSISTENT_ACROSS_FLOW: readonly OverlayKind[] = ['settings', 'debug'];

describe('XState v5 HUD Overlay State Machine (src/game/hud/overlayMachine.ts)', () => {
  it('starts in none with clean context and toggles all overlays individually', () => {
    const ctrl = createOverlayController();
    expect(ctrl.state).toBe('none');
    expect(ctrl.context).toEqual({ returnFocusEl: null, openedFrom: null });
    expect(ctrl.isOpen()).toBe(false);
    expect(isOverlayOpen(ctrl.state)).toBe(false);

    expect(OVERLAY_KINDS).toEqual(expect.arrayContaining([...GAMEPLAY_BOUND]));
    for (const kind of OVERLAY_KINDS) {
      const toggleType = TOGGLE_EVENT_BY_KIND[kind];
      ctrl.send({ type: toggleType });
      expect(ctrl.state).toBe(kind);
      expect(ctrl.isOpen()).toBe(true);
      expect(ctrl.isOpen(kind)).toBe(true);
      expect(isOverlayOpen(ctrl.state)).toBe(true);

      ctrl.send({ type: toggleType });
      expect(ctrl.state).toBe('none');
      expect(ctrl.isOpen()).toBe(false);
      expect(ctrl.isOpen(kind)).toBe(false);

      ctrl.send({ type: 'OPEN', overlay: kind });
      expect(ctrl.state).toBe(kind);
      ctrl.send({ type: 'TOGGLE', overlay: kind });
      expect(ctrl.state).toBe('none');
    }

    ctrl.dispose();
  });

  it('enforces mutual exclusion across all overlays without passing through none', () => {
    const ctrl = createOverlayController();
    const observed: string[] = [];
    const unsub = ctrl.subscribe((state) => observed.push(state));

    for (const from of OVERLAY_KINDS) {
      for (const to of OVERLAY_KINDS) {
        if (from === to) continue;

        // Open `from` -> switch directly to `to` via OPEN
        ctrl.send({ type: 'OPEN', overlay: from });
        observed.length = 0;
        ctrl.send({ type: 'OPEN', overlay: to });
        expect(ctrl.state).toBe(to);
        expect(ctrl.context.openedFrom).toBe(from);
        expect(observed).toEqual([to]);

        // Switch back from `to` to `from` via generic TOGGLE
        observed.length = 0;
        ctrl.send({ type: 'TOGGLE', overlay: from });
        expect(ctrl.state).toBe(from);
        expect(ctrl.context.openedFrom).toBe(to);
        expect(observed).toEqual([from]);

        // Switch to `to` via dedicated TOGGLE_* event
        observed.length = 0;
        ctrl.send({ type: TOGGLE_EVENT_BY_KIND[to] });
        expect(ctrl.state).toBe(to);
        expect(ctrl.context.openedFrom).toBe(from);
        expect(observed).toEqual([to]);

        // Explicit open: false for an inactive overlay does not close the active one
        ctrl.send({ type: 'TOGGLE', overlay: from, open: false });
        expect(ctrl.state).toBe(to);
        ctrl.send({ type: TOGGLE_EVENT_BY_KIND[from], open: false });
        expect(ctrl.state).toBe(to);

        ctrl.send({ type: 'CLOSE' });
        expect(ctrl.state).toBe('none');
      }
    }

    unsub();
    ctrl.dispose();
  });

  it('dismisses every active overlay deterministically on ESCAPE, BACKDROP_CLICK, CLOSE, and DISMISS', () => {
    const ctrl = createOverlayController();
    const dismissEvents: readonly OverlayEvent[] = [
      { type: 'ESCAPE' },
      { type: 'BACKDROP_CLICK' },
      { type: 'CLOSE' },
      { type: 'DISMISS' },
    ];

    // No-op in `none`: state and context stay clean even if dismiss events are sent
    const observedInNone: string[] = [];
    const unsub = ctrl.subscribe((state) => observedInNone.push(state));
    for (const ev of dismissEvents) {
      ctrl.send(ev);
      expect(ctrl.state).toBe('none');
      expect(ctrl.context).toEqual({ returnFocusEl: null, openedFrom: null });
    }
    expect(observedInNone.every((s) => s === 'none')).toBe(true);

    // Every active overlay closes cleanly to `none` and resets context
    for (const kind of OVERLAY_KINDS) {
      for (const ev of dismissEvents) {
        const fakeTrigger = { tagName: 'BUTTON' } as unknown as HTMLElement;
        ctrl.send({ type: 'OPEN', overlay: kind, returnFocusEl: fakeTrigger });
        expect(ctrl.state).toBe(kind);
        expect(ctrl.context).toEqual({ returnFocusEl: fakeTrigger, openedFrom: 'none' });

        ctrl.send(ev);
        expect(ctrl.state).toBe('none');
        expect(ctrl.context).toEqual({ returnFocusEl: null, openedFrom: null });
      }
    }

    unsub();
    ctrl.dispose();
  });

  it('closes gameplay-bound overlays on FLOW_LEFT_PLAY while keeping settings and debug', () => {
    const ctrl = createOverlayController();

    for (const kind of GAMEPLAY_BOUND) {
      expect(isGameplayBoundOverlay(kind)).toBe(true);
      ctrl.send({ type: 'OPEN', overlay: kind });
      expect(ctrl.state).toBe(kind);
      ctrl.send({ type: 'FLOW_LEFT_PLAY' });
      expect(ctrl.state).toBe('none');
      expect(ctrl.context).toEqual({ returnFocusEl: null, openedFrom: null });
    }

    for (const kind of PERSISTENT_ACROSS_FLOW) {
      expect(isGameplayBoundOverlay(kind)).toBe(false);
      ctrl.send({ type: 'OPEN', overlay: kind });
      expect(ctrl.state).toBe(kind);
      ctrl.send({ type: 'FLOW_LEFT_PLAY' });
      expect(ctrl.state).toBe(kind);
      ctrl.send({ type: 'CLOSE' });
    }

    expect(isGameplayBoundOverlay('none')).toBe(false);
    ctrl.dispose();
  });

  it('respects explicit open: true / open: false payloads idempotently across all overlays', () => {
    const ctrl = createOverlayController();

    for (const kind of OVERLAY_KINDS) {
      const toggleType = TOGGLE_EVENT_BY_KIND[kind];
      ctrl.send({ type: toggleType, open: false });
      expect(ctrl.state).toBe('none');
      ctrl.send({ type: 'TOGGLE', overlay: kind, open: false });
      expect(ctrl.state).toBe('none');

      ctrl.send({ type: toggleType, open: true });
      expect(ctrl.state).toBe(kind);
      ctrl.send({ type: toggleType, open: true });
      expect(ctrl.state).toBe(kind);
      ctrl.send({ type: 'TOGGLE', overlay: kind, open: true });
      expect(ctrl.state).toBe(kind);

      ctrl.send({ type: 'TOGGLE', overlay: kind, open: false });
      expect(ctrl.state).toBe('none');
    }

    ctrl.dispose();
  });

  it('tracks and preserves returnFocusEl across overlay switches until dismissed', () => {
    const ctrl = createOverlayController();
    const hudButton = { id: 'minimap-btn' } as unknown as HTMLElement;
    const atlasButton = { id: 'atlas-btn' } as unknown as HTMLElement;

    ctrl.send({ type: 'OPEN', overlay: 'localMap', returnFocusEl: hudButton });
    expect(ctrl.context).toEqual({ returnFocusEl: hudButton, openedFrom: 'none' });

    // Switching localMap -> worldMap without overriding returnFocusEl preserves original trigger
    ctrl.send({ type: 'OPEN', overlay: 'worldMap' });
    expect(ctrl.context).toEqual({ returnFocusEl: hudButton, openedFrom: 'localMap' });

    // Explicitly passing a new returnFocusEl updates it
    ctrl.send({ type: 'OPEN', overlay: 'settings', returnFocusEl: atlasButton });
    expect(ctrl.context).toEqual({ returnFocusEl: atlasButton, openedFrom: 'worldMap' });

    ctrl.send({ type: 'ESCAPE' });
    expect(ctrl.context).toEqual({ returnFocusEl: null, openedFrom: null });

    ctrl.dispose();
  });

  it('maintains capturesInput() parity across all overlays and flow states', () => {
    const ctrl = createOverlayController();
    const nonPlayingFlows: readonly FlowName[] = ['title', 'paused', 'dead'];

    // Playing with no overlay, no collapse, not typing -> does not capture input
    expect(ctrl.capturesInput('playing')).toBe(false);
    expect(capturesOverlayInput({ overlay: 'none', flow: 'playing' })).toBe(false);

    // Every non-playing flow captures input even when overlay is none
    for (const flow of nonPlayingFlows) {
      expect(ctrl.capturesInput(flow)).toBe(true);
      expect(capturesOverlayInput({ overlay: 'none', flow })).toBe(true);
    }

    // Collapse sequence or text typing captures input during playing
    expect(ctrl.capturesInput('playing', { collapseActive: true })).toBe(true);
    expect(ctrl.capturesInput('playing', { typing: true })).toBe(true);
    expect(capturesOverlayInput({ overlay: 'none', flow: 'playing', collapseActive: true })).toBe(true);
    expect(capturesOverlayInput({ overlay: 'none', flow: 'playing', typing: true })).toBe(true);

    // Every one of the 7 overlays captures input while playing
    for (const kind of OVERLAY_KINDS) {
      ctrl.send({ type: 'OPEN', overlay: kind });
      expect(ctrl.capturesInput('playing')).toBe(true);
      expect(capturesOverlayInput({ overlay: kind, flow: 'playing' })).toBe(true);
      ctrl.send({ type: 'ESCAPE' });
      expect(ctrl.capturesInput('playing')).toBe(false);
    }

    ctrl.dispose();
  });
});
