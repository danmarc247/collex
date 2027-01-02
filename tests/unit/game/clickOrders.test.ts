import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { type ClickOrders, createClickOrders, type Hovered } from '../../../src/game/game/clickOrders';
import { createSim, destroySim } from '../../../src/sim/create';
import { MANUAL_GEAR_PICKUP_RADIUS } from '../../../src/sim/systems/loot';
import { type Actions, type Command, noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Drop, Position } from '../../../src/sim/world/traits';

const NOTHING: Hovered = { enemy: null, gear: null, station: null };
const CLICK = { pressed: true, shift: false };
const HELD = { pressed: false, shift: false };
const GROUND = { x: 9, z: 9 };

describe('orders of the left button', () => {
  let sim: Sim;
  let actions: Actions;
  let orders: ClickOrders;
  let terminalHit = false;
  const focus = { x: 0, z: 0 };
  const commands: Command[] = [];
  const useStation = vi.fn();

  beforeEach(() => {
    sim = createSim({ seed: 7, scene: 'hub' });
    actions = noActions();
    focus.x = 0;
    commands.length = 0;
    terminalHit = false;
    useStation.mockClear();
    orders = createClickOrders({
      sim,
      focus,
      actions,
      command: (cmd) => commands.push(cmd),
      useStation,
      clickTerminal: () => terminalHit,
    });
  });
  afterEach(() => destroySim(sim));

  test('dragging over the feet stops once and does not restart on small pointer movements', () => {
    orders.hold(NOTHING, GROUND, CLICK);
    for (const x of [0.6, 0.82, -0.87, 0.7, 1.02]) {
      orders.hold(NOTHING, { x, z: 0 }, HELD);
      expect(actions.moveTo).toBeNull();
    }
    orders.hold(NOTHING, { x: 1.3, z: 0 }, HELD);
    expect(actions.moveTo?.x).toBe(1.3);
    orders.hold(NOTHING, { x: 0.6, z: 0 }, CLICK);
    expect(actions.moveTo?.x).toBe(0.6);
  });

  test('the ground is followed while the button is held', () => {
    expect(orders.hold(NOTHING, GROUND, HELD)).toBe(false);
    expect(actions.moveTo).toEqual({ ...GROUND, smooth: true });
  });

  test('an enemy out of reach is walked to, one in reach is attacked; shift attacks on the spot', () => {
    expect(orders.hold({ ...NOTHING, enemy: { x: 30, z: 0 } }, GROUND, HELD)).toBe(false);
    expect(actions.moveTo).toEqual({ x: 30, z: 0 });
    expect(orders.hold({ ...NOTHING, enemy: { x: 0.5, z: 0 } }, GROUND, HELD)).toBe(true);
    expect(actions).toMatchObject({ moveTo: null, aimX: 0.5, aimZ: 0 });
    expect(orders.hold(NOTHING, GROUND, { pressed: true, shift: true })).toBe(true);
    expect(actions.moveTo).toBeNull();
  });

  test('a distant station opens on arrival, once; a near one at once', () => {
    orders.hold({ ...NOTHING, station: { x: 8, z: 0 } }, GROUND, CLICK);
    orders.arrive();
    expect(useStation).not.toHaveBeenCalled();
    focus.x = 5;
    orders.arrive();
    orders.arrive();
    expect(useStation).toHaveBeenCalledTimes(1);
    expect(actions.moveTo).toBeNull();
    orders.hold({ ...NOTHING, station: { x: 8, z: 0 } }, GROUND, CLICK);
    expect(useStation).toHaveBeenCalledTimes(2);
  });

  test('distant gear is taken on arrival, and a new order forgets it', () => {
    const gear = { entityId: 42, x: 8, z: 0 };
    orders.hold({ ...NOTHING, gear }, GROUND, CLICK);
    focus.x = 8 - MANUAL_GEAR_PICKUP_RADIUS + 0.2;
    orders.arrive();
    expect(commands).toEqual([{ type: 'pickup_item', dropEntityId: 42 }]);

    focus.x = 0;
    orders.hold({ ...NOTHING, gear }, GROUND, CLICK);
    orders.hold(NOTHING, GROUND, HELD);
    focus.x = 8;
    orders.arrive();
    expect(commands).toHaveLength(1);
  });

  test('a click on the terminal does not move the hero', () => {
    actions.moveTo = { x: 1, z: 1 };
    terminalHit = true;
    orders.hold(NOTHING, GROUND, CLICK);
    expect(actions.moveTo).toBeNull();
  });

  test('a click on the name of an item finds the item itself', () => {
    const e = sim.world.spawn(Drop({ what: 'item' }), Position({ x: 20, z: 0 })) as number;
    orders.pickUp(e);
    expect(actions.moveTo).toEqual({ x: 20, z: 0 });
    expect(commands).toEqual([]);
    focus.x = 20;
    orders.pickUp(e, 20, 0);
    expect(commands).toEqual([{ type: 'pickup_item', dropEntityId: e }]);
  });

  test('an NPC talk click uses tighter reach and tracks live resolved coordinates', () => {
    const live = { x: 8, z: 0 };
    orders.hold({ ...NOTHING, station: { x: 2.8, z: 0, talk: true } }, GROUND, CLICK);
    expect(useStation).not.toHaveBeenCalled();
    expect(actions.moveTo).toEqual({ x: 2.8, z: 0 });
    focus.x = 0.5;
    orders.arrive();
    expect(useStation).not.toHaveBeenCalled();
    focus.x = 0.7;
    orders.arrive();
    expect(useStation).toHaveBeenCalledTimes(1);

    useStation.mockClear();
    focus.x = 0;
    orders.hold(
      { ...NOTHING, station: { x: live.x, z: live.z, talk: true, resolve: () => live } },
      GROUND,
      CLICK,
    );
    live.x = 12;
    live.z = 1;
    orders.arrive();
    expect(actions.moveTo).toEqual({ x: 12, z: 1 });
    expect(useStation).not.toHaveBeenCalled();
    focus.x = 10.5;
    focus.z = 1;
    orders.arrive();
    expect(useStation).toHaveBeenCalledTimes(1);
    focus.z = 0;
  });

  test('when useStation returns false within talk reach, keeps walking closer down to 1.1 m', () => {
    let calls = 0;
    const retryOrders = createClickOrders({
      sim,
      focus,
      actions,
      command: (cmd) => commands.push(cmd),
      useStation: () => {
        calls++;
        return false;
      },
      clickTerminal: () => terminalHit,
    });
    focus.x = 0;
    retryOrders.hold({ ...NOTHING, station: { x: 2.0, z: 0, talk: true } }, GROUND, CLICK);
    expect(calls).toBe(1);
    expect(actions.moveTo).toEqual({ x: 2.0, z: 0 });
    focus.x = 0.5;
    retryOrders.arrive();
    expect(calls).toBe(2);
    expect(actions.moveTo).toEqual({ x: 2.0, z: 0 });
    focus.x = 1.0;
    retryOrders.arrive();
    expect(calls).toBe(3);
    expect(actions.moveTo).toBeNull();
  });
});
