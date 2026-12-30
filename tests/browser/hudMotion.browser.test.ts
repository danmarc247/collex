import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { menuMotionStarted } from '../../src/game/hud/menuMotion';
import type { HudIntents, HudState } from '../../src/game/hud/state';

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;

const bodyAnimations = () =>
  Array.from(host.querySelectorAll<HTMLElement>('.dlg-body')).flatMap((b) =>
    b.getAnimations({ subtree: true }).filter((a) => a.id.startsWith('mm:')),
  );

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  const intents: HudIntents = {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  };
  store = createHudStore();
  hud = createHud(host, store, intents);
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

const panel = () => host.querySelector<HTMLElement>('[data-testid=inventory-panel]') as HTMLElement;

describe('HUD panel motion', () => {
  test('opening the inventory is visible and focusable immediately, even while animating', () => {
    store.setState({ flow: 'playing' });
    const before = menuMotionStarted();
    hud.toggleInventory(true);
    expect(menuMotionStarted()).toBeGreaterThan(before);
    expect(panel().hidden).toBe(false);
    expect(panel().contains(document.activeElement)).toBe(true);
    expect(getComputedStyle(panel().querySelector('.dlg-body') as HTMLElement).opacity).toBe('1');
  });

  test('reduced motion starts no animation', () => {
    store.setState({ flow: 'playing', settings: { ...store.getState().settings, reducedMotion: true } });
    const before = menuMotionStarted();
    hud.toggleInventory(true);
    expect(menuMotionStarted()).toBe(before);
    expect(bodyAnimations()).toHaveLength(0);
    expect(panel().hidden).toBe(false);
  });

  test('closing and disposing leave no running animations', () => {
    store.setState({ flow: 'playing' });
    hud.toggleInventory(true);
    hud.toggleInventory(false);
    expect(bodyAnimations()).toHaveLength(0);
    hud.toggleInventory(true);
    hud.dispose();
    expect(bodyAnimations()).toHaveLength(0);
    hud = createHud(host, store, {
      command: () => {},
      flow: () => {},
      openStation: () => {},
      toggleInventory: () => {},
      settings: () => {},
      uiSound: () => {},
    });
  });
});
