import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createInput } from '../../src/engine/input';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { createTicker } from '../../src/game/hud/character/ticker';

const noop = () => {};
const intents = {
  command: noop,
  flow: noop,
  openStation: noop,
  toggleInventory: noop,
  settings: noop,
  uiSound: noop,
};
let host: HTMLElement;
let hud: Hud;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  hud = createHud(host, createHudStore(), intents);
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

test('a widget that fails on mount releases its element and registration', () => {
  const el = document.createElement('div');
  const dispose = vi.fn();
  const widget = { id: 'broken', slot: 'br' as const, order: 0, el, dispose };
  expect(() =>
    hud.registerWidget({
      ...widget,
      update() {
        throw new Error('mount failed');
      },
    }),
  ).toThrow('mount failed');
  expect(el.isConnected).toBe(false);
  expect(dispose).toHaveBeenCalledOnce();
  const off = hud.registerWidget({ ...widget, update: noop });
  expect(el.isConnected).toBe(true);
  off();
  expect(dispose).toHaveBeenCalledTimes(2);
});

test('a throwing widget cannot prevent HUD teardown or run again', () => {
  const dispose = vi.fn(() => {
    throw new Error('dispose failed');
  });
  hud.registerWidget({
    id: 'broken',
    slot: 'br',
    order: 0,
    el: document.createElement('div'),
    update: noop,
    dispose,
  });
  expect(() => hud.dispose()).toThrow('dispose failed');
  expect(host.childElementCount).toBe(0);
  hud.dispose();
  expect(dispose).toHaveBeenCalledOnce();
});

test('20 mount cycles release global listeners and viewport observers even with inventory open', () => {
  hud.dispose();
  const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
  const remove = vi.spyOn(EventTarget.prototype, 'removeEventListener');
  const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
  const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
  const capture = (options?: boolean | EventListenerOptions) =>
    typeof options === 'boolean' ? options : !!options?.capture;
  try {
    for (let i = 0; i < 20; i++) {
      const canvas = document.createElement('canvas');
      const input = createInput(canvas);
      const ticker = createTicker(host);
      const store = createHudStore();
      store.setState({ flow: 'playing' });
      hud = createHud(host, store, intents);
      hud.toggleInventory(true);
      expect(host.querySelector<HTMLElement>('[data-testid="inventory-panel"]')?.hidden).toBe(false);
      hud.dispose();
      ticker.dispose();
      input.dispose();
      expect(host.childElementCount).toBe(0);
      const remaining = add.mock.calls.flatMap(([type, fn, options], idx) => {
        const target = add.mock.contexts[idx];
        if (target !== window && target !== document && target !== canvas) return [];
        if (typeof options === 'object' && options?.signal?.aborted) return [];
        if (
          remove.mock.calls.some(
            ([event, listener, opts], j) =>
              remove.mock.contexts[j] === target &&
              event === type &&
              listener === fn &&
              capture(opts) === capture(options),
          )
        )
          return [];
        return [type];
      });
      expect(remaining).toEqual([]);
      expect(observe).toHaveBeenCalled();
      for (const observer of observe.mock.contexts) expect(disconnect.mock.contexts).toContain(observer);
      for (const spy of [add, remove, observe, disconnect]) spy.mockClear();
    }
  } finally {
    for (const spy of [add, remove, observe, disconnect]) spy.mockRestore();
  }
});
