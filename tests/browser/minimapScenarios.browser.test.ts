/**
 * Scenarios of openspec/specs/minimap that need the mounted HUD or a real canvas.
 * More of them are in minimap.browser.test.ts.
 */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createHud, createHudStore, initialHudState } from '../../src/game/hud';
import { createMinimap, type MinimapPart } from '../../src/game/hud/minimap';
import { rimAngle } from '../../src/game/hud/minimap/geometry';
import { registerMapMarkerProvider } from '../../src/game/hud/minimap/registry';
import { createFogLayer } from '../../src/game/hud/minimap/staticLayer';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { hexToWorld } from '../../src/sim/core';

const W = 60;
const TILES = Array.from({ length: W * W }, (_, i) => {
  const c = i % W;
  const r = Math.floor(i / W);
  return c === 0 || r === 0 || c === W - 1 || r === W - 1 ? 2 : 1;
});
const at = (col: number, row: number) => hexToWorld(col, row);
let nowMs = 0;
/** Advances the virtual clock past the minimap's 50 ms redraw throttle. */
const advance = () => {
  nowMs += 55;
};

function state(over: Partial<HudState> = {}): HudState {
  return {
    ...initialHudState(),
    scene: 'tenement',
    flow: 'playing',
    map: { w: W, h: W, tiles: TILES, rev: 1 },
    me: { ...at(6, 6), angle: 0 },
    minimap: {
      rooms: [{ x: 2, y: 2, w: 10, h: 10, kind: 'start', anchor: false }],
      crates: [],
      threats: [],
      packs: [],
    },
    ...over,
  };
}

const cleanups: (() => void)[] = [];
beforeEach(() => {
  expect(cleanups).toEqual([]);
  nowMs = 0;
});
afterEach(() => {
  for (const clean of cleanups.splice(0).reverse()) clean();
  vi.restoreAllMocks();
});

function host(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'hud';
  document.body.append(el);
  cleanups.push(() => el.remove());
  return el;
}

function minimap(): { mm: MinimapPart; root: HTMLElement } {
  const root = host();
  const mm = createMinimap({ now: () => nowMs });
  root.append(mm.el);
  cleanups.push(() => mm.dispose?.());
  return { mm, root };
}

function mountHud() {
  const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
  cleanups.push(() => nowSpy.mockRestore());
  const root = host();
  const flows: unknown[] = [];
  const intents: HudIntents = {
    command: () => {},
    flow: (f) => flows.push(f),
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  };
  const store = createHudStore();
  const hud = createHud(root, store, intents);
  cleanups.push(() => hud.dispose());
  store.setState(state());
  const q = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const shown = (id: string) => {
    const el = q(id);
    return !!el && !el.hidden && !el.closest('[hidden]');
  };
  const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key }));
  const update = () => {
    advance();
    store.setState({ me: { ...at(6, 6), angle: 0 } });
  };
  return { hud, store, flows, q, shown, press, update };
}

test('M in play', () => {
  const { q, shown, press, update } = mountHud();
  expect(shown('minimap-overlay')).toBe(false);
  press('m');
  update();
  expect(shown('minimap-overlay')).toBe(true);
  expect(q('minimap-overlay-readout')?.textContent).toMatch(/^HEX 006·006 · RM 1\/1/);
});

test('M with inventory open', () => {
  const { shown, press, update } = mountHud();
  press('i');
  update();
  expect(shown('inventory-panel')).toBe(true);
  press('m');
  update();
  expect(shown('inventory-panel')).toBe(false);
  expect(shown('minimap-overlay')).toBe(true);
});

test('Switch the display mode: the game is not paused and the flow is left alone', () => {
  const { q, store, flows, shown, press, update } = mountHud();
  press('m');
  update();
  for (const mode of ['transparent', 'panel']) {
    q('minimap-mode-toggle')?.click();
    update();
    expect(q('minimap-overlay')?.getAttribute('data-mode')).toBe(mode);
    expect(shown('minimap-overlay')).toBe(true);
  }
  expect(flows).toEqual([]);
  expect(store.getState().flow).toBe('playing');
});

test('Large level: a 120 x 120 zone starts unexplored at 8 px per metre, a larger one at 5', () => {
  const fog = createFogLayer();
  for (const [size, ppm] of [
    [120, 8],
    [121, 5],
  ] as const) {
    fog.reset({ w: size, h: size, tiles: new Array(size * size).fill(1) }, []);
    expect(fog.ppm).toBe(ppm);
    let revealed = 0;
    for (let row = 0; row < size; row++)
      for (let col = 0; col < size; col++) if (fog.isRevealed(col, row)) revealed++;
    expect(revealed).toBe(0);
  }
  fog.reset({ w: 44, h: 44, tiles: new Array(44 * 44).fill(1) }, []);
  expect(fog.isRevealed(43, 43)).toBe(false);
  fog.reset({ w: 44, h: 44, tiles: new Array(44 * 44).fill(1) }, [], true);
  expect(fog.isRevealed(43, 43)).toBe(true);
});

test('Exit far away', () => {
  const { mm, root } = minimap();
  const canvas = root.querySelector<HTMLCanvasElement>('[data-testid="hud-minimap"]');
  const g = canvas?.getContext('2d');
  if (!canvas || !g) throw new Error('missing radar');
  const pixels = () => g.getImageData(0, 0, canvas.width, canvas.height).data;
  const still = state();
  still.settings = { ...still.settings, reducedMotion: true };
  mm.update(still);
  advance();
  mm.update(still);
  const without = pixels();
  const exit = { x: still.me.x + 90, z: still.me.z, kind: 'exit' as const };
  advance();
  mm.update({ ...still, dots: [exit] });
  const withExit = pixels();
  expect(mm.activeWaypoint()).toMatchObject({ source: 'objective', label: 'EXIT' });
  expect(root.querySelector('[data-testid="minimap-waypoint-dist"]')?.textContent).toBe('90 m');
  const th = rimAngle(90, 0, still.azimuth);
  const half = canvas.width / 2;
  const changed: number[] = [];
  for (let i = 0; i < withExit.length; i += 4) {
    if (
      withExit[i] === without[i] &&
      withExit[i + 1] === without[i + 1] &&
      withExit[i + 2] === without[i + 2]
    )
      continue;
    const x = ((i / 4) % canvas.width) - half;
    const y = Math.floor(i / 4 / canvas.width) - half;
    if (Math.hypot(x, y) < half * 0.6) continue;
    changed.push(Math.abs(Math.atan2(Math.sin(Math.atan2(y, x) - th), Math.cos(Math.atan2(y, x) - th))));
  }
  expect(changed.length).toBeGreaterThan(0);
  expect(Math.max(...changed)).toBeLessThan(0.3);
});

test('Pin over objective', () => {
  const { mm } = minimap();
  const exit = { ...at(40, 6), kind: 'exit' as const };
  const frame = state({ dots: [exit] });
  const draw = () => {
    advance();
    mm.update(frame);
  };
  draw();
  expect(mm.activeWaypoint()).toMatchObject({ source: 'objective', x: exit.x });
  const pin = at(11, 6);
  mm.setWaypoint({ col: 11, row: 6, ...pin, source: 'custom' });
  draw();
  expect(mm.activeWaypoint()).toMatchObject({ source: 'custom', x: pin.x });
  mm.setWaypoint(null);
  draw();
  expect(mm.activeWaypoint()).toMatchObject({ source: 'objective', x: exit.x });
});

test('Filter a category', () => {
  const { mm, root } = minimap();
  cleanups.push(
    registerMapMarkerProvider({
      id: 'filter-test',
      category: 'survey',
      label: 'Survey',
      getMarkers: () => [{ id: 'mark', ...at(10, 6), color: '#d71fe7', shape: 'dot', category: 'survey' }],
    }),
  );
  const frame = state();
  const draw = () => {
    advance();
    mm.update(frame);
  };
  draw();
  mm.setExpanded(true);
  draw();
  const hasMarker = () => {
    const c = mm.overlay.canvas;
    const data = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data ?? [];
    for (let i = 0; i < data.length; i += 4)
      if (data[i] === 215 && data[i + 1] === 31 && data[i + 2] === 231) return true;
    return false;
  };
  const toggle = root.querySelector<HTMLButtonElement>('[data-testid="minimap-legend-survey"]');
  if (!toggle) throw new Error('missing legend button');
  expect(hasMarker()).toBe(true);
  for (const pressed of [false, true]) {
    toggle.click();
    draw();
    expect(toggle.getAttribute('aria-pressed')).toBe(String(pressed));
    expect(hasMarker()).toBe(pressed);
  }
});
