/**
 * minimap-plus scenarios that need a real canvas and DOM (openspec/specs/minimap).
 * The minimap part is driven directly with synthetic HUD states; one test mounts the whole
 * HUD to check that the waypoint sends no intent.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { createInput } from '../../src/engine/input';
import { createHud, createHudStore, initialHudState } from '../../src/game/hud';
import { createMinimap, type MinimapPart } from '../../src/game/hud/minimap';
import type { MinimapFeed } from '../../src/game/hud/minimap/data';
import { dotIcon, drawIcon, ICON_KINDS } from '../../src/game/hud/minimap/icons';
import { registerMapMarkerProvider } from '../../src/game/hud/minimap/registry';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { hudViewScale } from '../../src/game/hud/viewportScale';
import { hexToWorld } from '../../src/sim/core';

const W = 60;
const H = 60;
/** Open floor with a wall ring and a wall column at col 30 (rows 1..58). */
function tiles(): number[] {
  const t = new Array(W * H).fill(1);
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++)
      if (r === 0 || c === 0 || r === H - 1 || c === W - 1 || c === 30) t[r * W + c] = 2;
  return t;
}
const TILES = tiles();
const ROOMS: MinimapFeed['rooms'] = [
  { x: 2, y: 2, w: 10, h: 10, kind: 'start', anchor: false },
  { x: 12, y: 2, w: 6, h: 3, kind: 'corridor', anchor: false },
  { x: 2, y: 20, w: 10, h: 10, kind: 'combat', anchor: false },
  { x: 40, y: 40, w: 10, h: 10, kind: 'anchor', anchor: true },
  { x: 18, y: 2, w: 10, h: 10, kind: 'combat', anchor: false },
];
const at = (col: number, row: number) => hexToWorld(col, row);

let host: HTMLElement;
let mm: MinimapPart;
let s: HudState;
let nowMs = 0;

function state(over: Partial<HudState> = {}, feed: Partial<MinimapFeed> = {}): HudState {
  s = {
    ...initialHudState(),
    scene: 'tenement',
    flow: 'playing',
    map: { w: W, h: H, tiles: TILES, rev: 1 },
    me: { ...at(6, 6), angle: 0 },
    minimap: { rooms: ROOMS, crates: [], threats: [], packs: [], ...feed },
    ...over,
  };
  return s;
}
/** Updates with a fresh frame by advancing the virtual clock past the 50 ms throttle. */
function drawn(st: HudState): void {
  nowMs += 55;
  mm.update(st);
}
function radarPixel(dxPx: number, dyPx: number): [number, number, number, number] {
  const c = host.querySelector<HTMLCanvasElement>('[data-testid="hud-minimap"]');
  if (!c) throw new Error('no radar');
  const size = Number.parseFloat(c.style.width);
  const dpr = c.width / size;
  const g = c.getContext('2d');
  const half = size / 2;
  const d = g?.getImageData(Math.round((half + dxPx) * dpr), Math.round((half + dyPx) * dpr), 1, 1).data;
  return [d?.[0] ?? 0, d?.[1] ?? 0, d?.[2] ?? 0, d?.[3] ?? 0];
}
const crimson = (p: number[]) => (p[0] ?? 0) > 180 && (p[1] ?? 0) < 90;

beforeEach(() => {
  nowMs = 0;
  host = document.createElement('div');
  host.className = 'hud';
  document.body.append(host);
  mm = createMinimap({ now: () => nowMs });
  host.append(mm.el);
});
afterEach(() => {
  mm.dispose?.();
  host.remove();
  vi.restoreAllMocks();
});

describe('minimap icons', () => {
  test('Shapes differ: the 10 icon masks are pairwise different', () => {
    const masks = ICON_KINDS.map((k) => {
      const c = document.createElement('canvas');
      c.width = 24;
      c.height = 24;
      const g = c.getContext('2d') as CanvasRenderingContext2D;
      drawIcon(g, k, 12, 12, 1.5);
      const d = g.getImageData(0, 0, 24, 24).data;
      let m = '';
      for (let i = 3; i < d.length; i += 4) m += (d[i] ?? 0) > 60 ? '1' : '0';
      return m;
    });
    expect(new Set(masks).size).toBe(10);
  });

  test('NPC and station: the merchant is an NPC, the vending machine a station', () => {
    expect(dotIcon({ x: 0, z: 0, kind: 'station', station: 'merchant' })).toBe('npc');
    expect(dotIcon({ x: 0, z: 0, kind: 'station', station: 'vending' })).toBe('station');
  });
});

describe('visited rooms', () => {
  test('Entering a room: start room then room 4 makes 2 visited of 4 non-corridor rooms', () => {
    drawn(state());
    drawn(state({ me: { ...at(14, 3), angle: 0 } }));
    drawn(state({ me: { ...at(22, 6), angle: 0 } }));
    expect(mm.visits()).toEqual({ visited: 2, total: 4 });
    expect(host.querySelector('[data-testid="minimap-sub"]')?.textContent).toContain('RM 2/4');
  });

  test('New level clears visits', () => {
    drawn(state());
    drawn(state({ me: { ...at(22, 6), angle: 0 } }));
    expect(mm.visits().visited).toBe(2);
    drawn(state({ map: { w: W, h: H, tiles: TILES, rev: 2 }, me: { ...at(6, 25), angle: 0 } }));
    expect(mm.visits().visited).toBe(1);
  });
});

describe('classic fog of war', () => {
  test('both maps dim and desaturate an exit behind a wall, then restore its colour', () => {
    const dots: HudState['dots'] = [{ ...at(28, 30), kind: 'exit' }];
    const strokes = new Map<string, string[]>();
    const original = CanvasRenderingContext2D.prototype.stroke;
    const spy = vi.spyOn(CanvasRenderingContext2D.prototype, 'stroke').mockImplementation(function (
      this: CanvasRenderingContext2D,
      path?: Path2D,
    ) {
      const id = this.canvas.dataset.testid;
      if (id && this.lineWidth === 1.25) {
        const list = strokes.get(id) ?? [];
        list.push(`${this.strokeStyle} ${this.globalAlpha.toFixed(2)}`);
        strokes.set(id, list);
      }
      Reflect.apply(original, this, path ? [path] : []);
    });
    try {
      drawn(state({ me: { ...at(26, 30), angle: 0 }, dots }));
      mm.setExpanded(true);
      for (const col of [26, 32, 26]) {
        strokes.clear();
        drawn(state({ me: { ...at(col, 30), angle: 0 }, dots }));
        for (const id of ['hud-minimap', 'minimap-overlay-canvas']) {
          expect(strokes.get(id), id).toContain(col === 32 ? '#ffffff 0.45' : '#18e0d0 1.00');
        }
      }
    } finally {
      spy.mockRestore();
    }
  });

  test('4K tactical map fits the Auto HUD and distinguishes explored floor from fog', async () => {
    await page.viewport(3840, 2160);
    try {
      host.style.setProperty('--hud-scale', String(hudViewScale(innerWidth, innerHeight)));
      drawn(state({ me: { ...at(6, 6), angle: 0 } }));
      mm.setExpanded(true);
      drawn(state({ me: { ...at(26, 30), angle: 0 } }));
      expect(mm.fogState(6, 6)).toBe(1);
      expect(mm.fogState(28, 30)).toBe(2);
      expect(mm.fogState(33, 30)).toBe(0);
      const canvas = document.querySelector('[data-testid=minimap-overlay-canvas]');
      if (!canvas) throw new Error('missing tactical map');
      const box = canvas.getBoundingClientRect();
      expect(box.width).toBeGreaterThan(0);
      expect(Math.min(box.top, box.left)).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(innerWidth);
      expect(box.bottom).toBeLessThanOrEqual(innerHeight);
      const shots: string | undefined = import.meta.env.VITE_SHOTS;
      if (shots) await page.screenshot({ path: `${shots}/fog-3840.png` });
    } finally {
      await page.viewport(1280, 720);
      // Drain the queued window resize event before synchronous tests run.
      await new Promise(requestAnimationFrame);
    }
  });

  test('A wall hides what is behind it', () => {
    drawn(state({ me: { ...at(26, 30), angle: 0 } }));
    expect(mm.fogState(28, 30)).toBe(2);
    expect(mm.fogState(30, 30)).toBe(2); // the wall itself
    expect(mm.fogState(33, 30)).toBe(0); // behind the wall: never seen
  });

  test('Enemy in a remembered cell is not drawn; re-entering restores it', () => {
    const enemy = at(28, 30);
    const dots: HudState['dots'] = [{ x: enemy.x, z: enemy.z, kind: 'enemy' }];
    const me = at(26, 30);
    const dx = (enemy.x - me.x) * 2.4;
    // Facing west so the heading hairline does not cover the enemy icon.
    drawn(state({ me: { ...me, angle: Math.PI }, dots }));
    expect(mm.fogState(28, 30)).toBe(2);
    expect(crimson(radarPixel(dx, 0))).toBe(true);
    // Step behind the wall column: the enemy's cell is remembered, not in view.
    const me2 = at(32, 30);
    drawn(state({ me: { ...me2, angle: Math.PI }, dots }));
    expect(mm.fogState(28, 30)).toBe(1);
    expect(crimson(radarPixel((enemy.x - me2.x) * 2.4, 0))).toBe(false);
    drawn(state({ me: { ...me, angle: Math.PI }, dots }));
    expect(mm.fogState(28, 30)).toBe(2);
    expect(crimson(radarPixel(dx, 0))).toBe(true);
  });

  test('Never seen pack stays hidden; a pack seen awake keeps its ping', () => {
    const far = at(26, 52);
    drawn(state({ me: { ...at(6, 6), angle: 0 } }, { packs: [{ id: 3, x: far.x, z: far.z, n: 2 }] }));
    expect(mm.knownPacks()).toEqual([]);
    drawn(state({ me: { ...at(26, 45), angle: 0 } }, { packs: [{ id: 3, x: far.x, z: far.z, n: 2 }] }));
    expect(mm.knownPacks().map((p) => p.id)).toEqual([3]);
    drawn(state({ me: { ...at(6, 6), angle: 0 } }, { packs: [{ id: 3, x: far.x, z: far.z, n: 2 }] }));
    expect(mm.knownPacks().map((p) => p.id)).toEqual([3]);
  });

  test('Last hostiles show through the fog: marked on the disc when near, at the rim when far', () => {
    const me = at(6, 6);
    const near = { x: me.x, z: me.z + 14 };
    const base = { me: { ...me, angle: 0 }, azimuth: 0 };
    const reds = () => {
      let n = 0;
      for (let y = -90; y <= 90; y++) for (let x = -90; x <= 90; x++) if (crimson(radarPixel(x, y))) n++;
      return n;
    };
    drawn(state(base));
    const none = reds();
    drawn(state(base, { stragglers: [near] }));
    const disc = reds();
    expect(disc).toBeGreaterThan(none + 10);
    drawn(state(base, { stragglers: [at(50, 50)] }));
    expect(reds()).toBeGreaterThan(none + 5);
  });

  test('Recompute per hex: 30 updates in one hex compute line of sight once', () => {
    drawn(state());
    const before = mm.stats().fov.count;
    for (let i = 0; i < 30; i++)
      mm.update(state({ me: { x: at(6, 6).x + i * 0.001, z: at(6, 6).z, angle: 0 } }));
    expect(mm.stats().fov.count - before).toBe(0);
  });

  test('Soft edge on, off with reduced motion', () => {
    drawn(state({ me: { ...at(10, 40), angle: 0 } }));
    const soft = mm.stats().fog.count;
    expect(soft).toBeGreaterThan(0);
    // The feather flag change alone forces a view repaint.
    drawn(
      state({
        me: { ...at(10, 40), angle: 0 },
        settings: { ...initialHudState().settings, reducedMotion: true },
      }),
    );
    expect(mm.stats().fov.count).toBe(2);
  });
});

describe('overlay and waypoint', () => {
  test('Planning without hostile positions', () => {
    const me = { ...at(6, 6), angle: 0 };
    drawn(state({ me }));
    mm.setExpanded(true);
    const spot = at(10, 6);
    const st = state(
      { me, dots: [{ ...spot, kind: 'enemy' }] },
      { packs: [{ ...spot, id: 2, n: 3 }], stragglers: [spot] },
    );
    drawn(st);
    const withEnemies = mm.overlay.canvas.toDataURL();
    drawn(state({ me }));
    expect(mm.overlay.canvas.toDataURL() === withEnemies).toBe(true);
  });
  test('Drag pans, small move clicks', () => {
    drawn(state());
    mm.setExpanded(true);
    const c = mm.overlay.canvas;
    const r = c.getBoundingClientRect();
    const vInit = mm.overlay.view();
    // Place click on revealed hex (11, 6) (~5.37 m east, beyond the 3.5 m auto-clear radius).
    const target = at(11, 6);
    const origin = { x: vInit.cx, z: vInit.cz };
    const scale = r.width / vInit.size;
    const cx = r.left + r.width / 2 + (target.x - origin.x) * vInit.ppm * scale;
    const cy = r.top + r.height / 2 + (target.z - origin.z) * vInit.ppm * scale;
    const ev = (type: string, x: number, y: number) =>
      c.dispatchEvent(
        new PointerEvent(type, { clientX: x, clientY: y, button: 0, pointerId: 1, bubbles: true }),
      );
    ev('pointerdown', cx, cy);
    ev('pointerup', cx + 3, cy);
    expect(mm.waypoint()).not.toBeNull();
    mm.setWaypoint(null);
    const v0 = mm.overlay.view();
    ev('pointerdown', cx, cy);
    ev('pointermove', cx + 40, cy);
    ev('pointerup', cx + 40, cy);
    expect(mm.waypoint()).toBeNull();
    const v1 = mm.overlay.view();
    expect((v0.cx - v1.cx) * v0.ppm).toBeCloseTo(40 * (v0.size / r.width), 3);
  });

  test('Zoom steps through keys and buttons', () => {
    drawn(state());
    mm.setExpanded(true);
    const label = () => host.querySelector('[data-testid="minimap-zoom"]')?.textContent;
    for (let i = 0; i < 5; i++) mm.overlay.zoomBy(-1);
    expect(label()).toBe('ZOOM 1/4');
    for (let i = 0; i < 5; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    expect(label()).toBe('ZOOM 4/4');
    host.querySelector<HTMLButtonElement>('[data-testid="minimap-zoom-out"]')?.click();
    expect(label()).toBe('ZOOM 3/4');
  });

  test('Corner radar keeps its position and the legend shows non-hostile icons', () => {
    drawn(state());
    const before = mm.el.querySelector('canvas')?.getBoundingClientRect();
    mm.setExpanded(true);
    const after = mm.el.querySelector('canvas')?.getBoundingClientRect();
    expect(after?.x).toBe(before?.x);
    expect(after?.y).toBe(before?.y);
    expect(host.querySelectorAll('[data-testid="minimap-legend"] li').length).toBe(7);
    expect(host.querySelector<HTMLElement>('[data-testid="minimap-legend"]')?.offsetParent).not.toBeNull();
  });

  test('Unrevealed hex: no waypoint', () => {
    drawn(state());
    const far = at(50, 50);
    expect(mm.overlay.placeAt(far.x, far.z)).toBe('none');
    expect(mm.waypoint()).toBeNull();
  });

  test('Snap, reached, and same hex clears', () => {
    drawn(state());
    // Hex (11, 6) is ~5.37 m east of player at (6, 6), outside the 3.5 m auto-clear radius.
    const p = at(11, 6);
    expect(mm.overlay.placeAt(p.x + 0.1, p.z - 0.1)).toBe('set');
    expect(mm.waypoint()).toMatchObject({ col: 11, row: 6 });
    expect(mm.overlay.placeAt(p.x, p.z)).toBe('cleared');
    mm.overlay.placeAt(p.x, p.z);
    mm.update(state({ me: { x: p.x - 1.0, z: p.z, angle: 0 } }));
    expect(mm.waypoint()).toBeNull();
  });

  test('Waypoint writes nothing: no intent is sent', () => {
    const calls: unknown[] = [];
    const intents: HudIntents = {
      command: (c) => calls.push(c),
      flow: (f) => calls.push(f),
      openStation: (x) => calls.push(x),
      toggleInventory: () => calls.push('inv'),
      settings: (x) => calls.push(x),
      uiSound: () => {},
    };
    const store = createHudStore();
    const root = document.createElement('div');
    document.body.append(root);
    const hud = createHud(root, store, intents);
    store.setState(state());
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
    const c = root.querySelector<HTMLCanvasElement>('[data-testid="minimap-overlay-canvas"]');
    expect(c).not.toBeNull();
    const r = (c as HTMLCanvasElement).getBoundingClientRect();
    for (const type of ['pointerdown', 'pointerup'])
      c?.dispatchEvent(
        new PointerEvent(type, {
          clientX: r.left + r.width / 2 + 8,
          clientY: r.top + r.height / 2,
          button: 0,
          pointerId: 2,
        }),
      );
    c?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }));
    expect(calls).toEqual([]);
    hud.dispose();
    root.remove();
  });
});

describe('look and budget', () => {
  test('Reduced motion: two frames 250 ms apart are pixel-identical', () => {
    const st = state(
      { settings: { ...initialHudState().settings, reducedMotion: true } },
      {
        packs: [{ id: 1, x: at(26, 40).x, z: at(26, 40).z, n: 3 }],
      },
    );
    drawn(st);
    mm.overlay.placeAt(at(9, 6).x, at(9, 6).z);
    drawn(st);
    const c = host.querySelector<HTMLCanvasElement>('[data-testid="hud-minimap"]') as HTMLCanvasElement;
    const a = c.toDataURL();
    const drawsBefore = mm.stats().radar.count;
    nowMs += 250;
    mm.update(st);
    expect(mm.stats().radar.count).toBe(drawsBefore);
    expect(c.toDataURL()).toBe(a);
  });

  test('Text size: readout is 1.5 times larger at text size 1.5', () => {
    drawn(state());
    const el = host.querySelector<HTMLElement>('[data-testid="minimap-readout"]') as HTMLElement;
    const base = Number.parseFloat(getComputedStyle(el).fontSize);
    host.style.setProperty('--hud-scale', '1.5');
    expect(Number.parseFloat(getComputedStyle(el).fontSize)).toBeCloseTo(base * 1.5, 1);
  });

  test('Throttle: 60 updates in one second redraw the radar at most 20 times', () => {
    drawn(state());
    const before = mm.stats().radar.count;
    const t0 = nowMs;
    for (let i = 0; i < 60; i++) {
      nowMs = t0 + Math.round(((i + 1) * 1000) / 60);
      mm.update(state({ me: { x: at(6, 6).x + i * 0.05, z: at(6, 6).z, angle: 0 } }));
    }
    const draws = mm.stats().radar.count - before;
    expect(draws).toBeGreaterThan(0);
    expect(draws).toBeLessThanOrEqual(20);
    expect(mm.stats().radar.ms / mm.stats().radar.count).toBeLessThan(4);
  });

  test('Static layer untouched while standing', () => {
    drawn(state());
    mm.setExpanded(true);
    drawn(state());
    const before = mm.stats().overlayMap.count;
    for (let i = 0; i < 30; i++) drawn(state());
    expect(mm.stats().overlayMap.count).toBe(before);
    expect(mm.stats().overlayLive.count).toBeGreaterThan(0);
  });
});

test('Canvas resize updates cached pointer and viewport bounds', async () => {
  drawn(state());
  mm.setExpanded(true);
  const c = mm.overlay.canvas;
  const input = createInput(c);
  try {
    for (const size of [320, 200]) {
      c.style.setProperty('width', `${size}px`, 'important');
      c.style.setProperty('height', `${size}px`, 'important');
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const rect = c.getBoundingClientRect();
      expect(rect.width).toBeCloseTo(size);
      const start = mm.overlay.view();
      for (const [type, x] of [
        ['pointerdown', 0.5],
        ['pointermove', 0.75],
        ['pointerup', 0.75],
      ] as const) {
        c.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            pointerId: 1,
            clientX: rect.left + x * size,
            clientY: rect.top + 0.25 * size,
          }),
        );
      }
      expect(input.pointer.inside).toBe(true);
      expect(input.pointer.x).toBeCloseTo(0.5);
      expect(input.pointer.y).toBeCloseTo(0.5);
      expect((start.cx - mm.overlay.view().cx) * start.ppm).toBeCloseTo(start.size / 4, 3);
    }
  } finally {
    input.dispose();
  }
});

// Scenario: Token override
test('HUD palette overrides reach the chrome and cached painters without style reads on redraw', () => {
  host.style.setProperty('--map-frame-border', '#123456');
  host.style.setProperty('--map-disc-bg', '#321456');
  host.style.setProperty('--map-waypoint-color', '#ab56ef');
  mm.refreshTokens();
  drawn(state());
  expect(mm.tokens()).toMatchObject({ frameBorder: '#123456', discBg: '#321456', waypoint: '#ab56ef' });
  const label = host.querySelector('.minimap-wpt-dist');
  if (!label) throw Error('missing waypoint label');
  expect(getComputedStyle(label).color).toBe('rgb(171, 86, 239)');
  const zoom = host.querySelector<HTMLButtonElement>('[data-testid="minimap-radar-zoom-in"]');
  if (!zoom) throw Error('missing zoom button');
  zoom.focus({ focusVisible: true } as FocusOptions);
  expect(getComputedStyle(zoom).borderTopColor).toBe('rgb(18, 52, 86)');
  const styles = vi.spyOn(window, 'getComputedStyle');
  try {
    drawn(s);
    drawn(s);
    expect(styles.mock.calls.filter(([el]) => el === mm.el)).toHaveLength(0);
  } finally {
    styles.mockRestore();
  }
});

// Scenario: Register and unregister
test('marker registration adds pigment on both maps and disposal removes it and its category', () => {
  drawn(state());
  mm.setExpanded(true);
  function hasMarker(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('missing map canvas');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 0; i < data.length; i += 4)
      if (data[i] === 215 && data[i + 1] === 31 && data[i + 2] === 231) return true;
    return false;
  }
  const radar = host.querySelector<HTMLCanvasElement>('[data-testid=hud-minimap]');
  if (!radar) throw Error('missing radar');
  const category = 'survey';
  const legend = () => host.querySelector('[data-testid=minimap-legend-survey]');
  const maps = () => [radar, mm.overlay.canvas].map(hasMarker);
  expect(maps()).toEqual([false, false]);
  const dispose = registerMapMarkerProvider({
    id: 'survey-test',
    category,
    label: 'Survey',
    getMarkers: () => [{ id: 'mark', ...at(10, 6), color: '#d71fe7', shape: 'dot', category }],
  });
  try {
    drawn(s);
    expect(legend()?.textContent).toContain('Survey');
    expect(maps()).toEqual([true, true]);
  } finally {
    dispose();
  }
  drawn(s);
  expect(legend()).toBeNull();
  expect(maps()).toEqual([false, false]);
});

test('Delete, Backspace and CLR WPT each remove a revealed pin while walls and fog reject placement', () => {
  drawn(state({ me: { ...at(26, 30), angle: 0 } }));
  mm.setExpanded(true);
  const p = at(21, 30);
  for (const key of ['Delete', 'Backspace', 'CLR WPT']) {
    expect(mm.overlay.placeAt(p.x, p.z)).toBe('set');
    expect(mm.waypoint()).toMatchObject(p);
    for (const col of [30, 34]) {
      const q = at(col, 30);
      expect(mm.overlay.placeAt(q.x, q.z)).toBe('none');
      expect(mm.waypoint()).toMatchObject(p);
    }
    if (key === 'CLR WPT')
      host.querySelector<HTMLButtonElement>('[data-testid=minimap-clear-waypoint]')?.click();
    else mm.overlay.canvas.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    expect(mm.waypoint()).toBeNull();
  }
});

test('transparent mode preserves the pinned hex and restores the panel', async () => {
  const frame = state({ me: { ...at(6, 6), angle: 0 } });
  drawn(frame);
  mm.setExpanded(true);
  drawn(frame);
  const pin = at(11, 6);
  expect(mm.overlay.placeAt(pin.x, pin.z)).toBe('set');
  const panel = host.querySelector('[data-testid=minimap-overlay]');
  const toggle = host.querySelector<HTMLButtonElement>('[data-testid=minimap-mode-toggle]');
  if (!toggle || !panel) throw Error('Missing tactical map mode toggle');
  for (const mode of ['transparent', 'panel']) {
    toggle.click();
    drawn(frame);
    expect(panel.getAttribute('data-mode')).toBe(mode);
    expect(toggle.getAttribute('aria-pressed')).toBe(String(mode === 'transparent'));
    expect(mm.waypoint()).toMatchObject({ col: 11, row: 6 });
    const shots = import.meta.env.VITE_REVIEW_SHOTS;
    if (shots) await page.screenshot({ path: `${shots}/map-${mode}.png` });
  }
});

test('the compass letters are at least 12 px', () => {
  const fonts: string[] = [];
  const real = CanvasRenderingContext2D.prototype.fillText;
  const watch = vi.spyOn(CanvasRenderingContext2D.prototype, 'fillText').mockImplementation(function (
    this: CanvasRenderingContext2D,
    ...args: Parameters<typeof real>
  ) {
    if (args[0] === 'N') fonts.push(this.font);
    real.apply(this, args);
  });
  try {
    drawn(state());
    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts)
      expect(Number.parseFloat(/([\d.]+)px/.exec(font)?.[1] ?? '0')).toBeGreaterThanOrEqual(12);
  } finally {
    watch.mockRestore();
  }
});
