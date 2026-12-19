import { describe, expect, it } from 'vitest';
import { createOverlayController } from '../../../src/game/hud/overlayMachine';

describe('XState v5 HUD Overlay State Machine (src/game/hud/overlayMachine.ts)', () => {
  it('starts in none and toggles inventory, worldMap, settings, and debug cleanly', () => {
    const ctrl = createOverlayController();
    expect(ctrl.state).toBe('none');

    ctrl.send({ type: 'TOGGLE_INVENTORY' });
    expect(ctrl.state).toBe('inventory');
    ctrl.send({ type: 'TOGGLE_INVENTORY' });
    expect(ctrl.state).toBe('none');

    ctrl.send({ type: 'TOGGLE_WORLD_MAP' });
    expect(ctrl.state).toBe('worldMap');
    ctrl.send({ type: 'CLOSE' });
    expect(ctrl.state).toBe('none');

    ctrl.send({ type: 'TOGGLE_SETTINGS', open: true });
    expect(ctrl.state).toBe('settings');
    ctrl.send({ type: 'TOGGLE_DEBUG' });
    expect(ctrl.state).toBe('debug');
    ctrl.send({ type: 'TOGGLE_DEBUG' });
    expect(ctrl.state).toBe('none');

    ctrl.dispose();
  });

  it('closes gameplay-bound overlays (inventory, worldMap) on FLOW_LEFT_PLAY while keeping settings', () => {
    const ctrl = createOverlayController();
    ctrl.send({ type: 'TOGGLE_INVENTORY' });
    ctrl.send({ type: 'FLOW_LEFT_PLAY' });
    expect(ctrl.state).toBe('none');

    ctrl.send({ type: 'TOGGLE_WORLD_MAP' });
    ctrl.send({ type: 'FLOW_LEFT_PLAY' });
    expect(ctrl.state).toBe('none');

    ctrl.send({ type: 'TOGGLE_SETTINGS' });
    ctrl.send({ type: 'FLOW_LEFT_PLAY' });
    expect(ctrl.state).toBe('settings');

    ctrl.dispose();
  });

  it('respects explicit open: true / open: false payloads idempotently', () => {
    const ctrl = createOverlayController();
    ctrl.send({ type: 'TOGGLE_INVENTORY', open: false });
    expect(ctrl.state).toBe('none');
    ctrl.send({ type: 'TOGGLE_INVENTORY', open: true });
    expect(ctrl.state).toBe('inventory');
    ctrl.send({ type: 'TOGGLE_INVENTORY', open: true });
    expect(ctrl.state).toBe('inventory');
    ctrl.send({ type: 'TOGGLE_INVENTORY', open: false });
    expect(ctrl.state).toBe('none');
    ctrl.dispose();
  });
});
