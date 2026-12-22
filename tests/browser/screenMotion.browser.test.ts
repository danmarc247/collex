import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { SCREEN_MOTION_STYLES, screenMotionStyle } from '../../src/game/hud/screenMotion';
import type { HudIntents, HudState } from '../../src/game/hud/state';

const intents: HudIntents = {
  command: () => {},
  flow: () => {},
  openStation: () => {},
  toggleInventory: () => {},
  settings: () => {},
  uiSound: () => {},
};

/** Every panel root that has to move, by the class its module gives it. */
const PANELS = [
  '.dlg:not(.dlg-title-screen)',
  '.story-dlg',
  '.stash-panel',
  '.hub-bounty-panel',
  '.telemetry-wall-panel',
  '.calibration-bench-panel',
  '.minimap-overlay',
] as const;

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  store = createHudStore();
  hud = createHud(host, store, intents);
  store.setState({ flow: 'playing' });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

const inventory = () => host.querySelector<HTMLElement>('[data-testid=inventory-panel]') as HTMLElement;
const cssAnimations = (el: HTMLElement) =>
  el.getAnimations().flatMap((a) => (a instanceof CSSAnimation ? [a.animationName] : []));
const display = (el: HTMLElement) => getComputedStyle(el).display;
const duration = (el: HTMLElement, name: string) => {
  const found = el.getAnimations().find((a) => a instanceof CSSAnimation && a.animationName === name);
  return found?.effect?.getComputedTiming().duration;
};
const settled = (el: HTMLElement) =>
  Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => undefined)));

describe('screen motion', () => {
  test('a menu unfolds within 160 ms and is focusable from the first frame', async () => {
    hud.toggleInventory(true);
    expect(cssAnimations(inventory())).toEqual(['collex-screen-in']);
    expect(duration(inventory(), 'collex-screen-in')).toBe(160);
    expect(inventory().contains(document.activeElement)).toBe(true);
    await settled(inventory());
    expect(cssAnimations(inventory())).toEqual([]);
    expect(getComputedStyle(inventory(), '::after').opacity).toBe('0');
  });

  test('the light is out before the line opens into a panel, so nothing large flashes', () => {
    hud.toggleInventory(true);
    const all = inventory()
      .getAnimations({ subtree: true })
      .filter((a) => a instanceof CSSAnimation);
    const light = all.filter((a) => a.animationName === 'collex-screen-light-in');
    expect(light).toHaveLength(1);
    for (const a of all) a.pause();
    const at = (ms: number) => {
      for (const a of all) a.currentTime = ms;
      return Number(getComputedStyle(inventory(), '::after').opacity);
    };
    expect(at(30)).toBe(1);
    for (const ms of [64, 70, 80, 120, 159]) expect(at(ms)).toBe(0);
  });

  test('a closing menu is closed at once, collapses without pointer input and is then gone', async () => {
    hud.toggleInventory(true);
    await settled(inventory());
    hud.toggleInventory(false);
    expect(inventory().hidden).toBe(true);
    expect(display(inventory())).not.toBe('none');
    expect(cssAnimations(inventory())).toEqual(['collex-screen-out']);
    expect(duration(inventory(), 'collex-screen-out')).toBe(110);
    expect(getComputedStyle(inventory()).pointerEvents).toBe('none');
    const button = inventory().querySelector('button') as HTMLElement;
    expect(getComputedStyle(button).pointerEvents).toBe('none');
    await new Promise((done) => requestAnimationFrame(done));
    expect(inventory().contains(document.activeElement)).toBe(false);
    await settled(inventory());
    await expect.poll(() => display(inventory())).toBe('none');
  });

  test('reopening during the collapse shows the menu at once with only the opening motion', async () => {
    hud.toggleInventory(true);
    await settled(inventory());
    hud.toggleInventory(false);
    expect(cssAnimations(inventory())).toEqual(['collex-screen-out']);
    hud.toggleInventory(true);
    expect(display(inventory())).not.toBe('none');
    expect(cssAnimations(inventory())).toEqual(['collex-screen-in']);
    expect(getComputedStyle(inventory()).pointerEvents).toBe('auto');
  });

  test.each(PANELS)('%s opens and closes with the shared motion', async (selector) => {
    const panels = Array.from(host.querySelectorAll<HTMLElement>(selector));
    expect(panels.length).toBeGreaterThan(0);
    // The service panels also switch an inline `display`, in the same call.
    const show = (panel: HTMLElement, on: boolean) => {
      panel.hidden = !on;
      if (inline.has(panel)) panel.style.display = on ? 'flex' : 'none';
    };
    const inline = new Set(panels.filter((panel) => panel.style.display !== ''));
    for (const panel of panels) {
      show(panel, true);
      expect(cssAnimations(panel), panel.className).toEqual(['collex-screen-in']);
      show(panel, false);
      expect(cssAnimations(panel), panel.className).toEqual(['collex-screen-out']);
      expect(display(panel), panel.className).not.toBe('none');
    }
    await Promise.all(panels.map(settled));
    for (const panel of panels)
      await expect.poll(() => display(panel), { message: panel.className }).toBe('none');
  });

  test('the skill loadout moves its window and fades the layer behind it', () => {
    const layer = host.querySelector<HTMLElement>('.slc-backdrop') as HTMLElement;
    const dialog = layer.querySelector<HTMLElement>('.slc-dialog') as HTMLElement;
    layer.hidden = false;
    expect(cssAnimations(layer)).toEqual(['collex-screen-shade-in']);
    expect(cssAnimations(dialog)).toEqual(['collex-screen-in']);
    layer.hidden = true;
    expect(cssAnimations(layer)).toEqual(['collex-screen-shade-out']);
    expect(cssAnimations(dialog)).toEqual(['collex-screen-out']);
  });

  test('the title screen keeps its own entrance and only collapses', async () => {
    store.setState({ flow: 'title' });
    await expect.poll(() => host.querySelector('.dlg-title-screen')).toBeTruthy();
    const title = host.querySelector<HTMLElement>('.dlg-title-screen') as HTMLElement;
    title.hidden = false;
    expect(cssAnimations(title)).not.toContain('collex-screen-in');
    title.hidden = true;
    expect(cssAnimations(title)).toEqual(['collex-screen-out']);
  });

  test('another style replaces the motion of every panel, without the line of light', async () => {
    host.querySelector('.hud')?.setAttribute('data-screen-style', 'fade');
    for (const selector of PANELS) {
      const panel = host.querySelector<HTMLElement>(selector) as HTMLElement;
      const inline = panel.style.display !== '';
      panel.hidden = false;
      if (inline) panel.style.display = 'flex';
      expect(cssAnimations(panel), selector).toEqual(['collex-screen-fade-in']);
      expect(getComputedStyle(panel, '::after').animationName, selector).toBe('none');
      panel.hidden = true;
      if (inline) panel.style.display = 'none';
      expect(cssAnimations(panel), selector).toEqual(['collex-screen-fade-out']);
      expect(getComputedStyle(panel).pointerEvents, selector).toBe('none');
    }
  });

  test('every style has its motion and is brief', () => {
    const root = host.querySelector('.hud') as HTMLElement;
    const layer = host.querySelector<HTMLElement>('.dlg-backdrop') as HTMLElement;
    for (const id of SCREEN_MOTION_STYLES) {
      root.setAttribute('data-screen-style', id);
      for (const [hidden, limit] of [
        [false, 200],
        [true, 150],
      ] as const) {
        inventory().hidden = hidden;
        layer.hidden = hidden;
        const [name = ''] = cssAnimations(inventory());
        expect(name, id).not.toBe('');
        expect(duration(inventory(), name), id).toBeLessThanOrEqual(limit);
      }
    }
  });

  test('the address can try a style; unknown names keep the default', () => {
    expect(['?motion=fade', '?motion=nope', ''].map(screenMotionStyle)).toEqual(['fade', 'line', 'line']);
  });

  test('Reduce flashing replaces the line of light by a plain fade at once, and back', () => {
    const root = host.querySelector('.hud') as HTMLElement;
    const set = (reduceFlashing: boolean) =>
      store.setState({ settings: { ...store.getState().settings, reduceFlashing } });
    expect(root.dataset.screenStyle).toBe('line');
    set(true);
    expect(root.dataset.screenStyle).toBe('fade');
    hud.toggleInventory(true);
    expect(cssAnimations(inventory())).toEqual(['collex-screen-fade-in']);
    set(false);
    expect(root.dataset.screenStyle).toBe('line');
  });

  test('the options menu has the Reduce flashing switch and stores it', () => {
    const box = host.querySelector<HTMLInputElement>('[data-testid=set-reduceFlashing]') as HTMLInputElement;
    expect(box.checked).toBe(false);
    const sent: unknown[] = [];
    intents.settings = (patch) => void sent.push(patch);
    box.click();
    intents.settings = () => {};
    expect(sent).toEqual([{ reduceFlashing: true }]);
  });

  test('the reduced-motion setting turns it off for opening and closing', () => {
    store.setState({ settings: { ...store.getState().settings, reducedMotion: true } });
    hud.toggleInventory(true);
    const layer = host.querySelector<HTMLElement>('.dlg-backdrop') as HTMLElement;
    expect(cssAnimations(inventory())).toEqual([]);
    expect(cssAnimations(layer)).toEqual([]);
    hud.toggleInventory(false);
    expect(display(inventory())).toBe('none');
    expect(display(layer)).toBe('none');
  });
});

test('normal menu entrances finish within 190 ms including staggered buttons', () => {
  const check = (id: string) => {
    const panel = host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    if (!panel) throw new Error(id);
    expect(panel.contains(document.activeElement), id).toBe(true);
    const animations = panel.getAnimations();
    expect(animations.length).toBeGreaterThan(0);
    for (const a of animations) expect(a.effect?.getComputedTiming().endTime, id).toBeLessThanOrEqual(190);
    const tweens = gsap.getTweensOf([
      panel,
      ...panel.querySelectorAll('.dlg-body,.dlg-title,.menu-buttons > button'),
    ]);
    expect(tweens.length).toBeGreaterThan(0);
    for (const t of tweens) expect(t.totalDuration() + t.delay(), id).toBeLessThanOrEqual(0.19);
  };
  store.setState({ flow: 'paused' });
  check('pause-screen');
  host.querySelector<HTMLButtonElement>('[data-testid=pause-settings]')?.click();
  check('settings-panel');
  store.setState({ flow: 'playing' });
  hud.toggleInventory(true);
  check('inventory-panel');
});

test('screen roots and buttons have square corners and no glow', async () => {
  const problems = new Set<string>();
  const seen = new Set<string>();
  const check = () => {
    for (const root of host.querySelectorAll<HTMLElement>('[role=dialog],.minimap-overlay')) {
      seen.add(root.dataset.testid ?? root.className);
      for (const el of [root, ...root.querySelectorAll('button')]) {
        const s = getComputedStyle(el);
        if (s.boxShadow !== 'none' || s.borderRadius !== '0px')
          problems.add([root.dataset.testid, el.className, s.boxShadow, s.borderRadius].join(' '));
      }
    }
  };
  store.setState({ settings: { ...store.getState().settings, reducedMotion: true }, flow: 'title' });
  await vi.dynamicImportSettled();
  await vi.waitFor(() => expect(host.querySelector('[data-testid=title-screen]')).not.toBeNull());
  check();
  store.setState({ flow: 'paused' });
  host.querySelector<HTMLButtonElement>('[data-testid=pause-settings]')?.click();
  check();
  store.setState({ flow: 'playing' });
  hud.toggleInventory(true);
  check();
  hud.toggleSkillLoadout(true);
  check();
  expect([...seen]).toEqual(
    expect.arrayContaining([
      'title-screen',
      'pause-screen',
      'dead-screen',
      'settings-panel',
      'inventory-panel',
      'world-map',
      'station-panel',
      'debug-atlas',
    ]),
  );
  expect([...problems]).toEqual([]);
});
