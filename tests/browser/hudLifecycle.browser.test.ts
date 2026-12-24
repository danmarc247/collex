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
  const canvas = document.createElement('canvas');
  const registrations = [window, document, canvas].map((target: EventTarget) =>
    vi.spyOn(target, 'addEventListener'),
  );
  const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
  const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
  try {
    for (let i = 0; i < 20; i++) {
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
      for (const add of registrations) {
        expect(add.mock.calls.length).toBeGreaterThan(0);
        const remaining = add.mock.calls.flatMap(([type, , options]) =>
          typeof options === 'object' && options?.signal?.aborted ? [] : [type],
        );
        expect(remaining).toEqual([]);
      }
      expect(observe).toHaveBeenCalled();
      for (const observer of observe.mock.contexts) expect(disconnect.mock.contexts).toContain(observer);
      for (const spy of [...registrations, observe, disconnect]) spy.mockClear();
    }
  } finally {
    for (const spy of [...registrations, observe, disconnect]) spy.mockRestore();
  }
});

test('a disposed HUD plays no hover sound and leaves no open dialog', () => {
  hud.dispose();
  const uiSound = vi.fn();
  const store = createHudStore();
  store.setState({ flow: 'paused' });
  hud = createHud(host, store, { ...intents, uiSound });
  const resume = host.querySelector<HTMLButtonElement>('[data-testid=pause-screen] button');
  if (!resume) throw new Error('the pause menu has no button');
  const root = host.querySelector<HTMLElement>('[data-testid=hud-root]');
  const pauseMenu = resume.closest<HTMLElement>('[role=dialog]');
  resume.dispatchEvent(new MouseEvent('mouseenter'));
  expect(uiSound).toHaveBeenCalledWith('hover');
  hud.dispose();
  uiSound.mockClear();
  root?.append(resume);
  resume.dispatchEvent(new MouseEvent('mouseenter'));
  expect(uiSound).not.toHaveBeenCalled();
  expect(root?.isConnected).toBe(false);
  expect([pauseMenu?.dataset.testid, pauseMenu?.hidden]).toEqual(['pause-screen', true]);
});
