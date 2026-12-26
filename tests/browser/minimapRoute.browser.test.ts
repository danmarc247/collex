import { expect, test, vi } from 'vitest';
import { initialHudState } from '../../src/game/hud';
import { createMinimap } from '../../src/game/hud/minimap';
import { EMPTY_FEED } from '../../src/game/hud/minimap/data';
import { drawRoute } from '../../src/game/hud/minimap/routeLine';
import { createMinimapFeed } from '../../src/game/hudSync/minimap';
import { hexToWorld, worldToHex } from '../../src/sim/core';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { step } from '../../src/sim/step';
import { noActions } from '../../src/sim/world/actions';
import { walkableLine } from '../../src/sim/world/route';

const pin = (col: number, row: number) => ({ col, row, ...hexToWorld(col, row) });
test('the minimap follows the last of two pins around a wall and clears on arrival', () => {
  const w = 52,
    h = 18;
  const walk = new Uint8Array(w * h).fill(1);
  for (let row = 1; row < 14; row++) walk[row * w + 25] = 0;
  const grid = { w, h, walk };
  const s = {
    ...initialHudState(),
    map: { w, h, tiles: walk, rev: 1 },
    me: { ...pin(4, 8), angle: 0 },
    minimap: { ...EMPTY_FEED, grid, tick: 0 },
  };
  const mm = createMinimap();
  document.body.append(mm.el);
  try {
    mm.update(s);
    mm.setExpanded(true);
    const dash = vi.spyOn(CanvasRenderingContext2D.prototype, 'setLineDash');
    mm.setWaypoint(pin(10, 8));
    mm.setWaypoint(pin(44, 8));
    mm.update(s);
    const path = mm.route();
    const lines = () =>
      dash.mock.calls.flatMap(([d], i) =>
        Array.from(d).join(',') === '4,3' ? [(dash.mock.contexts[i] as CanvasRenderingContext2D).canvas] : [],
      );
    expect(new Set(lines()).size).toBe(2);
    dash.mockClear();
    expect(path.length).toBeGreaterThan(2);
    expect(path.at(-1)).toEqual(hexToWorld(44, 8));
    const nav = { ...grid, dist: new Uint16Array(w * h), target: -1 };
    for (let i = 1; i < path.length; i++) {
      const prev = path[i - 1],
        next = path[i];
      expect(prev && next && walkableLine(nav, prev, next)).toBe(true);
    }
    mm.update({ ...s, me: { ...pin(44, 8), angle: 0 } });
    expect(mm.route()).toEqual([]);
    expect(lines()).toHaveLength(0);
    const blocked = walk.slice();
    for (let i = 25; i < blocked.length; i += w) blocked[i] = 0;
    mm.setWaypoint(pin(44, 8));
    mm.update({ ...s, minimap: { ...s.minimap, grid: { w, h, walk: blocked }, tick: 1 } });
    expect(lines()).toHaveLength(0);
    expect(mm.el.querySelector('[data-testid=minimap-legend]')?.textContent).toContain('NO ROUTE');
  } finally {
    vi.restoreAllMocks();
    mm.dispose?.();
    mm.el.remove();
  }
});
test('a static route leaves black fog completely untouched', () => {
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 100;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('need canvas');
  const project = (x: number, z: number) => ({ x: x * 20, y: z * 20 });
  const paint = () =>
    drawRoute(
      ctx,
      [pin(1, 2), pin(8, 2)],
      { isRevealed: (col) => col !== 4, isFloor: () => true },
      project,
      'white',
      true,
    );
  paint();
  const pixels = () => ctx.getImageData(0, 0, c.width, c.height).data;
  const first = pixels();
  const { x, y } = project(pin(4, 2).x, pin(4, 2).z);
  expect(ctx.getImageData(x - 8, y - 3, 16, 6).data.some(Boolean)).toBe(false);
  expect(ctx.getImageData(x - 43, y - 3, 25, 6).data.some(Boolean)).toBe(true);
  expect(ctx.getImageData(x + 18, y - 3, 25, 6).data.some(Boolean)).toBe(true);
  ctx.clearRect(0, 0, c.width, c.height);
  paint();
  expect(pixels()).toEqual(first);
});
test('a real hub click order survives a route drawing to a different station', () => {
  const sim = createSim({ scene: 'hub', seed: 7, skipPrologue: true }) as SimInternal;
  const mm = createMinimap();
  document.body.append(mm.el);
  try {
    const me = sim.level.start;
    const [first, second] = sim.level.stations.filter((p) => Math.hypot(p.x - me.x, p.z - me.z) > 4);
    if (!first || !second) throw new Error('need 2 distant stations');
    const actions = { ...noActions(), moveTo: { x: first.x, z: first.z } };
    step(sim, actions);
    const goal = sim.p.moveGoal,
      field = sim.p.moveField.slice();
    expect(goal).toBeGreaterThanOrEqual(0);
    const source = createMinimapFeed();
    source.begin(sim, [], 0);
    const s = { ...initialHudState(), map: source.map(sim), minimap: source.feed, me: { ...me, angle: 0 } };
    mm.update(s);
    mm.setExpanded(true);
    const dash = vi.spyOn(CanvasRenderingContext2D.prototype, 'setLineDash');
    mm.setWaypoint({ ...worldToHex(second.x, second.z), x: second.x, z: second.z });
    mm.update(s);
    expect(dash).toHaveBeenCalledWith([4, 3]);
    expect(sim.p.moveGoal).toBe(goal);
    expect(sim.p.moveField).toEqual(field);
    expect(actions.moveTo).toEqual({ x: first.x, z: first.z });
  } finally {
    vi.restoreAllMocks();
    mm.dispose?.();
    mm.el.remove();
    destroySim(sim);
  }
});

test('a 500-hex route is refused and a reachable order keeps the pin until arrival', () => {
  const w = 510,
    h = 12;
  const walk = new Uint8Array(w * h).fill(1);
  const state = {
    ...initialHudState(),
    map: { w, h, tiles: walk, rev: 1 },
    me: { ...pin(4, 6), angle: 0 },
    minimap: { ...EMPTY_FEED, grid: { w, h, walk }, tick: 1 },
  };
  const onTravel = vi.fn();
  const mm = createMinimap({ onTravel });
  document.body.append(mm.el);
  try {
    mm.update(state);
    mm.setExpanded(true);
    function travel() {
      const button = mm.el.querySelector<HTMLButtonElement>('[data-testid=minimap-travel]');
      if (!button) throw Error('missing travel button');
      button.click();
    }
    mm.setWaypoint(pin(504, 6));
    mm.update(state);
    travel();
    expect(mm.el.querySelector('[data-testid=minimap-legend]')?.textContent).toContain('NO ROUTE');
    expect(onTravel).not.toHaveBeenCalled();
    const end = pin(34, 6);
    mm.setWaypoint(end);
    mm.update(state);
    travel();
    expect(onTravel).toHaveBeenCalledWith(end);
    expect(mm.isExpanded()).toBe(false);
    mm.update({ ...state, me: { ...pin(32, 6), angle: 0 } });
    expect(mm.waypoint()).toEqual(end);
    expect(mm.route().length).toBeGreaterThan(0);
    mm.update({ ...state, me: { ...end, x: end.x - 0.44, angle: 0 } });
    expect(mm.waypoint()).toBeNull();
    expect(mm.route()).toEqual([]);
  } finally {
    mm.dispose?.();
    mm.el.remove();
  }
});

test('Radar guidance yields to pins', () => {
  const w = 30,
    h = 20;
  const walk = new Uint8Array(w * h).fill(1);
  const a = pin(10, 10),
    b = pin(16, 10);
  const s = {
    ...initialHudState(),
    map: { w, h, tiles: walk, rev: 1 },
    me: { ...a, angle: 0 },
    minimap: { ...EMPTY_FEED, grid: { w, h, walk }, tick: 0, stragglers: [b], cleanupRoute: [a, b] },
  };
  const mm = createMinimap();
  document.body.append(mm.el);
  try {
    const dash = vi.spyOn(CanvasRenderingContext2D.prototype, 'setLineDash');
    const strokes = () =>
      dash.mock.calls.flatMap(([d], i) =>
        Array.from(d).join(',') === '4,3' ? [(dash.mock.contexts[i] as CanvasRenderingContext2D).canvas] : [],
      );
    mm.update(s);
    mm.setExpanded(true);
    expect(new Set(strokes()).size).toBe(1);
    expect(mm.route()).toEqual([]);
    dash.mockClear();
    mm.setWaypoint(pin(10, 16));
    mm.update(s);
    expect(strokes()).toHaveLength(2);
    expect(new Set(strokes()).size).toBe(2);
  } finally {
    vi.restoreAllMocks();
    mm.dispose?.();
    mm.el.remove();
  }
});
