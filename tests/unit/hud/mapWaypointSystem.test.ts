import { afterEach, describe, expect, test, vi } from 'vitest';
import { createMinimap } from '../../../src/game/hud/minimap';
import type { Waypoint } from '../../../src/game/hud/minimap/data';
import {
  CUSTOM_WAYPOINT_ARRIVE_RADIUS,
  formatDistanceMetres,
  GEOMETRY,
  HEADING_CONE_HALF_ANGLE,
  RADAR_ZOOM_STEPS,
  radarRangeMetres,
  radarScaleForStep,
  resolveActiveWaypoint,
  rimAngle,
  stepRadarZoom,
} from '../../../src/game/hud/minimap/geometry';
import { createOverlay, type OverlayInput } from '../../../src/game/hud/minimap/overlay';
import { createRadarPainter } from '../../../src/game/hud/minimap/radar';
import {
  clearMapMarkerProviders,
  collectProviderMarkers,
  isMarkerVisibleUnderFog,
  listMapMarkerProviders,
  type MapMarkerContext,
  registerMapMarkerProvider,
} from '../../../src/game/hud/minimap/registry';
import type { FogLayer } from '../../../src/game/hud/minimap/staticLayer';
import { createMapTokenCache, DEFAULT_MAP_TOKENS, readMapTokens } from '../../../src/game/hud/minimap/tokens';
import { DEFAULT_SETTINGS, type HudState } from '../../../src/game/hud/state';
import { hexToWorld } from '../../../src/sim/core';

function makeHudState(overrides: Partial<HudState> = {}): HudState {
  const tiles = new Uint8Array(16 * 16).fill(1);
  return {
    flow: 'playing',
    scene: 'tenement',
    place: 'THE STACKS',
    depth: 2,
    hp: 100,
    hpMax: 100,
    energy: 100,
    energyMax: 100,
    dodgeCooling: false,
    dodgeCooldownPct: 0,
    compliance: 0,
    friction: 0,
    streak: 0,
    stims: 1,
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    kills: 0,
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    sheet: {} as HudState['sheet'],
    prompt: null,
    openStation: null,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 0, stimPrice: 0 },
    telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0 },
    map: { w: 16, h: 16, tiles, rev: 1 },
    me: { x: 0, z: 0, angle: 0 },
    azimuth: 0,
    dots: [],
    minimap: { rooms: [], crates: [], threats: [], packs: [] },
    barks: [],
    floats: [],
    loot: [],
    decay: 0,
    settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
    fps: 0,
    ...overrides,
  };
}

function makeFog(
  opts: {
    revealed?: (col: number, row: number) => boolean;
    visible?: (col: number, row: number) => boolean;
    floor?: (col: number, row: number) => boolean;
  } = {},
): FogLayer {
  return {
    canvas: null,
    viewCanvas: null,
    ppm: 6,
    rev: 1,
    visits: {
      visited: new Set<number>(),
      clear: () => {},
      enter: () => -1,
      count: () => ({ visited: 2, total: 5 }),
    },
    paints: { count: 0, ms: 0 },
    fovCost: { count: 0, ms: 0 },
    reset: () => {},
    update: () => {},
    isRevealed: opts.revealed ?? (() => true),
    isVisible: opts.visible ?? (() => true),
    isFloor: opts.floor ?? (() => true),
  };
}

class FakeElement {
  tagName: string;
  className = '';
  textContent = '';
  hidden = false;
  disabled = false;
  width = 0;
  height = 0;
  style: Record<string, string> = {};
  attrs = new Map<string, string>();
  children: FakeElement[] = [];
  parent: FakeElement | null = null;
  private classes = new Set<string>();
  private listeners = new Map<string, Array<(e: unknown) => void>>();
  private ctx2d: FakeCtx2D | null = null;

  classList = {
    contains: (c: string) => this.classes.has(c),
    toggle: (c: string, force?: boolean) => {
      const next = force ?? !this.classes.has(c);
      if (next) this.classes.add(c);
      else this.classes.delete(c);
      return next;
    },
  };

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'hidden') this.hidden = true;
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }
  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }
  append(...nodes: (FakeElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n !== 'string') {
        n.parent = this;
        this.children.push(n);
      }
    }
  }
  remove(): void {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  addEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(
      type,
      list.filter((f) => f !== fn),
    );
  }
  dispatchEvent(event: { type: string; [k: string]: unknown }): boolean {
    const list = this.listeners.get(event.type) ?? [];
    for (const fn of list) fn(event);
    return true;
  }
  click(): void {
    this.dispatchEvent({ type: 'click', stopPropagation: () => {}, preventDefault: () => {} });
  }
  getContext(kind: string): FakeCtx2D | null {
    if (kind !== '2d') return null;
    if (!this.ctx2d) this.ctx2d = new FakeCtx2D();
    return this.ctx2d;
  }
  focus(): void {}
  blur(): void {}
  setPointerCapture(): void {}
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 480, height: 480 };
  }
  findByTestId(id: string): FakeElement | null {
    if (this.attrs.get('data-testid') === id) return this;
    for (const c of this.children) {
      const hit = c.findByTestId(id);
      if (hit) return hit;
    }
    return null;
  }
}

class FakeCtx2D {
  fillStyle = '';
  strokeStyle = '';
  lineWidth = 1;
  globalAlpha = 1;
  font = '';
  textAlign = '';
  textBaseline = '';
  imageSmoothingEnabled = true;
  arcs: Array<{ x: number; y: number; r: number; start: number; end: number; fillStyle: string }> = [];
  strokes: Array<{ strokeStyle: string }> = [];
  fills: Array<{ fillStyle: string }> = [];
  texts: Array<{ text: string; x: number; y: number }> = [];

  setTransform(): void {}
  clearRect(): void {}
  save(): void {}
  restore(): void {}
  beginPath(): void {}
  closePath(): void {}
  clip(): void {}
  moveTo(): void {}
  lineTo(): void {}
  rect(): void {}
  fillRect(): void {}
  strokeRect(): void {}
  drawImage(): void {}
  setLineDash(): void {}
  arc(x: number, y: number, r: number, start: number, end: number): void {
    this.arcs.push({ x, y, r, start, end, fillStyle: this.fillStyle });
  }
  fill(): void {
    this.fills.push({ fillStyle: this.fillStyle });
  }
  stroke(): void {
    this.strokes.push({ strokeStyle: this.strokeStyle });
  }
  fillText(text: string, x: number, y: number): void {
    this.texts.push({ text, x, y });
  }
}

function installFakeDom(cssVars: Record<string, string> = {}) {
  const winTarget = new EventTarget();
  const fakeWindow = {
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    location: { search: '' },
    addEventListener: winTarget.addEventListener.bind(winTarget),
    removeEventListener: winTarget.removeEventListener.bind(winTarget),
    dispatchEvent: winTarget.dispatchEvent.bind(winTarget),
  };
  const fakeDocument = {
    activeElement: null as unknown,
    createElement: (tag: string) => new FakeElement(tag),
  };
  class MockResizeObserver {
    observe = vi.fn();
    disconnect = vi.fn();
    unobserve = vi.fn();
  }
  const getComputedStyleSpy = vi.fn(() => ({
    getPropertyValue: (prop: string) => cssVars[prop] ?? '',
  }));

  vi.stubGlobal('document', fakeDocument);
  vi.stubGlobal('window', fakeWindow);
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
  vi.stubGlobal('getComputedStyle', getComputedStyleSpy);

  return { fakeWindow, fakeDocument, getComputedStyleSpy };
}

afterEach(() => {
  clearMapMarkerProviders();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ui-map-and-waypoint-system: geometry, zoom, waypoint priority, and distance', () => {
  test('discrete corner radar zoom steps [1.5, 2.4, 3.6] clamp cleanly and update radarRangeMetres', () => {
    expect(RADAR_ZOOM_STEPS).toEqual([1.5, 2.4, 3.6]);
    expect(GEOMETRY.radarZoomSteps).toEqual([1.5, 2.4, 3.6]);
    expect(stepRadarZoom(1, -1)).toBe(0);
    expect(stepRadarZoom(0, -1)).toBe(0);
    expect(stepRadarZoom(1, 1)).toBe(2);
    expect(stepRadarZoom(2, 1)).toBe(2);

    const wideRange = radarRangeMetres(176, radarScaleForStep(0));
    const stdRange = radarRangeMetres(176, radarScaleForStep(1));
    const closeRange = radarRangeMetres(176, radarScaleForStep(2));
    expect(wideRange).toBeGreaterThan(stdRange);
    expect(stdRange).toBeGreaterThan(closeRange);
    expect(wideRange).toBeCloseTo(72 / 1.5, 4);
    expect(closeRange).toBeCloseTo(72 / 3.6, 4);
  });

  test('formatDistanceMetres formats rounded non-negative distances with " m" suffix', () => {
    expect(formatDistanceMetres(42)).toBe('42 m');
    expect(formatDistanceMetres(41.6)).toBe('42 m');
    expect(formatDistanceMetres(0.2)).toBe('0 m');
    expect(formatDistanceMetres(-5)).toBe('0 m');
    expect(formatDistanceMetres(Number.NaN)).toBe('0 m');
  });

  test('resolveActiveWaypoint prioritizes custom pin over rimPointer provider and exit beacon, with fallback', () => {
    const exitDot = { x: 40, z: 0, kind: 'exit' };
    const bounty = { x: 20, z: 10, rimPointer: true, priority: 5, label: 'BOUNTY', color: '#ffaa00' };
    const highPrio = { x: 30, z: -5, rimPointer: true, priority: 10, label: 'SHRINE', color: '#00ffaa' };
    const customPin = { x: 15, z: 25, label: 'CUSTOM' };

    // 1. Custom pin wins over both provider and exit.
    const w1 = resolveActiveWaypoint(customPin, [exitDot], [bounty, highPrio]);
    expect(w1).toEqual({ x: 15, z: 25, source: 'custom', label: 'CUSTOM' });

    // 2. Without custom pin, highest-priority rimPointer provider wins over exit.
    const w2 = resolveActiveWaypoint(null, [exitDot], [bounty, highPrio]);
    expect(w2).toEqual({ x: 30, z: -5, source: 'objective', label: 'SHRINE', color: '#00ffaa' });

    // 3. Without custom pin or rimPointer provider, open exit dot acts as objective beacon.
    const w3 = resolveActiveWaypoint(null, [exitDot], [{ x: 10, z: 10, rimPointer: false }]);
    expect(w3).toEqual({ x: 40, z: 0, source: 'objective', label: 'EXIT' });

    // 4. None present -> null.
    expect(resolveActiveWaypoint(null, [{ x: 5, z: 5, kind: 'enemy' }], [])).toBeNull();
  });

  test('CUSTOM_WAYPOINT_ARRIVE_RADIUS is 3.5 metres', () => {
    expect(CUSTOM_WAYPOINT_ARRIVE_RADIUS).toBe(3.5);
    expect(GEOMETRY.arriveRadius).toBe(3.5);
  });
});

describe('ui-map-and-waypoint-system: CSS token bridge', () => {
  test('readMapTokens returns crisp dark-noir defaults without DOM and respects --map-* overrides', () => {
    expect(readMapTokens(null)).toEqual(DEFAULT_MAP_TOKENS);

    const dom = installFakeDom({
      '--map-frame-border': '#00ffcc',
      '--map-disc-bg': '#101418',
      '--map-waypoint-color': '#ffcc00',
      '--map-overlay-alpha': '0.42',
    });
    const el = new FakeElement('div') as unknown as Element;
    const cache = createMapTokenCache();

    const t1 = cache.get(el);
    expect(t1.frameBorder).toBe('#00ffcc');
    expect(t1.discBg).toBe('#101418');
    expect(t1.waypoint).toBe('#ffcc00');
    expect(t1.overlayAlpha).toBeCloseTo(0.42, 4);
    expect(t1.north).toBe(DEFAULT_MAP_TOKENS.north);

    // Cached reads must not call getComputedStyle again.
    cache.get(el);
    cache.get(el);
    expect(dom.getComputedStyleSpy).toHaveBeenCalledTimes(1);

    // Invalidation triggers a fresh read.
    cache.invalidate();
    cache.get(el);
    expect(dom.getComputedStyleSpy).toHaveBeenCalledTimes(2);
  });
});

describe('ui-map-and-waypoint-system: marker provider registry', () => {
  const ctx: MapMarkerContext = { scene: 'tenement', depth: 2, me: { x: 0, z: 0, angle: 0 }, decay: 0 };

  test('registers, replaces duplicate IDs, sorts by priority, and disposes cleanly', () => {
    const fog = makeFog();
    const d1 = registerMapMarkerProvider({
      id: 'bounties',
      label: 'Bounty',
      category: 'bounty',
      color: '#ffaa00',
      getMarkers: () => [
        { id: 'b2', x: 5, z: 5, category: 'bounty', priority: 10 },
        { id: 'b1', x: 1, z: 1, category: 'bounty', priority: 2 },
      ],
    });
    expect(listMapMarkerProviders()).toHaveLength(1);

    const markers = collectProviderMarkers(ctx, fog);
    expect(markers.map((m) => m.id)).toEqual(['b1', 'b2']);

    // Duplicate ID replaces deterministically; stale dispose must not delete replacement.
    const d2 = registerMapMarkerProvider({
      id: 'bounties',
      label: 'Bounty v2',
      category: 'bounty',
      getMarkers: () => [{ id: 'b3', x: 2, z: 2, category: 'bounty' }],
    });
    expect(listMapMarkerProviders()).toHaveLength(1);
    d1(); // stale handle
    expect(listMapMarkerProviders()).toHaveLength(1);
    expect(collectProviderMarkers(ctx, fog).map((m) => m.id)).toEqual(['b3']);

    d2();
    expect(listMapMarkerProviders()).toHaveLength(0);
    expect(collectProviderMarkers(ctx, fog)).toEqual([]);
  });

  // Scenario: Hidden cell and failing provider
  test('enforces fog visibility modes (visible | revealed | always), legend filters, and error isolation', () => {
    const visiblePos = hexToWorld(2, 2);
    const revealedOnlyPos = hexToWorld(4, 4);
    const unrevealedPos = hexToWorld(8, 8);
    const fog = makeFog({
      visible: (c, r) => c === 2 && r === 2,
      revealed: (c, r) => (c === 2 && r === 2) || (c === 4 && r === 4),
    });

    expect(
      isMarkerVisibleUnderFog(
        { id: 'm1', x: visiblePos.x, z: visiblePos.z, category: 't', visibility: 'visible' },
        fog,
      ),
    ).toBe(true);
    expect(
      isMarkerVisibleUnderFog(
        { id: 'm2', x: revealedOnlyPos.x, z: revealedOnlyPos.z, category: 't', visibility: 'visible' },
        fog,
      ),
    ).toBe(false);
    expect(
      isMarkerVisibleUnderFog(
        { id: 'm3', x: revealedOnlyPos.x, z: revealedOnlyPos.z, category: 't', visibility: 'revealed' },
        fog,
      ),
    ).toBe(true);
    expect(
      isMarkerVisibleUnderFog(
        { id: 'm4', x: unrevealedPos.x, z: unrevealedPos.z, category: 't', visibility: 'always' },
        fog,
      ),
    ).toBe(true);

    // Register a throwing provider alongside a valid provider.
    registerMapMarkerProvider({
      id: 'broken',
      label: 'Broken',
      category: 'broken',
      getMarkers: () => {
        throw new Error('boom');
      },
    });
    registerMapMarkerProvider({
      id: 'shrines',
      label: 'Shrine',
      category: 'shrine',
      getMarkers: () => [
        {
          id: 'hidden-vis',
          x: unrevealedPos.x,
          z: unrevealedPos.z,
          category: 'shrine',
          visibility: 'visible',
        },
        {
          id: 'shown-rev',
          x: revealedOnlyPos.x,
          z: revealedOnlyPos.z,
          category: 'shrine',
          visibility: 'revealed',
        },
        {
          id: 'shown-always',
          x: unrevealedPos.x,
          z: unrevealedPos.z,
          category: 'shrine',
          visibility: 'always',
        },
      ],
    });

    const all = collectProviderMarkers(ctx, fog);
    expect(all.map((m) => m.id)).toEqual(['shown-rev', 'shown-always']);

    // Legend category filter hides the category cleanly.
    const filtered = collectProviderMarkers(ctx, fog, new Set(['shrine']));
    expect(filtered).toEqual([]);
  });
});

describe('ui-map-and-waypoint-system: corner minimap & radar painter', () => {
  test('radar draws live heading cone with 0.45 rad half-angle and --map-cone-* tokens', () => {
    installFakeDom();
    const painter = createRadarPainter();
    const ctx = new FakeCtx2D();
    const s = makeHudState({ me: { x: 0, z: 0, angle: Math.PI / 4 }, azimuth: 0.3 });
    const tokens = { ...DEFAULT_MAP_TOKENS, coneFill: 'rgba(1,2,3,0.25)', coneStroke: 'rgba(4,5,6,0.9)' };

    painter.draw(ctx as unknown as CanvasRenderingContext2D, 176, 1, {
      s,
      feed: { rooms: [], crates: [], threats: [], packs: [] },
      fog: makeFog(),
      trail: { xs: [], zs: [] },
      waypoint: null,
      pulse: 0.5,
      radarScale: 3.4,
      tokens,
    });

    const expectedHead = rimAngle(Math.cos(Math.PI / 4), Math.sin(Math.PI / 4), 0.3);
    const coneArc = ctx.arcs.find((a) => a.fillStyle === 'rgba(1,2,3,0.25)');
    expect(coneArc).toBeDefined();
    expect(coneArc?.start).toBeCloseTo(expectedHead - HEADING_CONE_HALF_ANGLE, 6);
    expect(coneArc?.end).toBeCloseTo(expectedHead + HEADING_CONE_HALF_ANGLE, 6);
    expect(ctx.strokes.some((st) => st.strokeStyle === 'rgba(4,5,6,0.9)')).toBe(true);
  });

  test('Smallest text size on the maps: the radar draws no letters below 12 px', () => {
    installFakeDom();
    const ctx = new FakeCtx2D();
    const fonts: string[] = [];
    Object.defineProperty(ctx, 'font', { set: (font: string) => fonts.push(font), get: () => fonts.at(-1) });
    const base = makeHudState({ dots: [{ kind: 'enemy', x: 1, z: 1 }] as never });
    createRadarPainter().draw(ctx as unknown as CanvasRenderingContext2D, 176, 1, {
      s: { ...base, settings: { ...base.settings, textScale: 0.75 } },
      feed: { rooms: [], crates: [], threats: [], packs: [] },
      fog: makeFog(),
      trail: { xs: [], zs: [] },
      waypoint: null,
      pulse: 0.5,
      radarScale: 3.4,
      tokens: DEFAULT_MAP_TOKENS,
    });
    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts)
      expect(Number.parseFloat(font.replace(/^\D+/, '')), font).toBeGreaterThanOrEqual(12);
  });

  test('corner minimap zoom controls, off-radar 42 m readout, and 3.5 m custom waypoint auto-clear', () => {
    installFakeDom();
    let nowMs = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => {
      nowMs += 60;
      return nowMs;
    });
    const mm = createMinimap();
    const root = mm.el as unknown as FakeElement;

    // Zoom controls step through [1.5, 2.4, 3.6].
    expect(mm.radarZoomIndex()).toBe(1);
    expect(mm.radarScale()).toBe(2.4);
    const zoomIn = root.findByTestId('minimap-radar-zoom-in');
    const zoomOut = root.findByTestId('minimap-radar-zoom-out');
    expect(zoomIn).not.toBeNull();
    expect(zoomOut).not.toBeNull();
    zoomIn?.click();
    expect(mm.radarScale()).toBe(3.6);
    zoomIn?.click(); // clamped at max
    expect(mm.radarScale()).toBe(3.6);
    zoomOut?.click();
    zoomOut?.click();
    expect(mm.radarScale()).toBe(1.5);
    zoomIn?.click();

    const withExit = (x: number) =>
      makeHudState({ me: { x, z: 0, angle: 0 }, dots: [{ x: 2, z: 0, kind: 'exit' }] });
    // Initialize level state first, then place an off-radar active waypoint at 42 m.
    mm.update(withExit(0));
    mm.setWaypoint({ col: 20, row: 0, x: 42, z: 0, source: 'custom' });
    mm.update(withExit(0));
    const distEl = root.findByTestId('minimap-waypoint-dist');
    expect(distEl).not.toBeNull();
    expect(distEl?.hidden).toBe(false);
    expect(distEl?.textContent).toBe('42 m');

    // Moving to 3.6 m keeps the custom waypoint; moving to 3.5 m auto-clears it.
    mm.update(withExit(38.4));
    expect(mm.waypoint()).not.toBeNull();

    mm.update(withExit(38.5));
    expect(mm.waypoint()).toBeNull();

    expect(mm.activeWaypoint()).toMatchObject({ source: 'objective', x: 2 });
    // Objective/exit beacon is never auto-cleared when player stands within 3.5 m.
    mm.update(
      makeHudState({
        me: { x: 1, z: 0, angle: 0 },
        dots: [{ x: 2, z: 0, kind: 'exit' }],
      }),
    );
    expect(mm.activeWaypoint()?.source).toBe('objective');
    mm.dispose?.();
  });
});

describe('ui-map-and-waypoint-system: dual-mode large tactical map overlay', () => {
  test('toggles panel <-> transparent mode preserving pan/zoom/waypoint, displays clearance header, and filters legend', () => {
    installFakeDom();
    let waypoint: Waypoint | null = { col: 3, row: 3, x: 5, z: 5, source: 'custom' };
    const fog = makeFog({
      revealed: (c, r) => c < 6 && r < 6,
      floor: (c, r) => c !== 5 || r !== 5,
    });
    const overlay = createOverlay({
      fog,
      getWaypoint: () => waypoint,
      setWaypoint: (w) => {
        waypoint = w;
      },
      onClose: () => {},
    });
    overlay.setMapBounds(80, 80);

    const disposeProvider = registerMapMarkerProvider({
      id: 'bounty-test',
      label: 'Bounty',
      category: 'bounty',
      color: '#ffaa00',
      getMarkers: () => [{ id: 'b1', x: 2, z: 2, category: 'bounty' }],
    });

    const input: OverlayInput = {
      s: makeHudState({
        place: 'SUB-DECK MEDIA // FLOOR 2',
        sectorClearance: {
          hudMode: 'clearance',
          clearanceLabel: 'SECTOR CLEARANCE',
          clearancePct: 68,
          initialHostiles: 25,
          defeatedHostiles: 17,
          remainingHostiles: 8,
          stragglerPingsActive: false,
          stragglerPings: [],
          bossState: 'dormant',
          bossSummonTelegraph: 0,
          telegraphAlert: null,
          telegraphBeacon: null,
          bossSpawnTile: null,
          exitGateUnlocked: false,
          guaranteedBossLootAwarded: false,
        },
      }),
      feed: { rooms: [], crates: [], threats: [], packs: [] },
      trail: { xs: [], zs: [] },
      pulse: 0.5,
    };

    overlay.setOpen(true, input);
    const root = overlay.el as unknown as FakeElement;

    // Sector & Zone + Clearance progress header.
    expect(root.findByTestId('minimap-overlay-sector')?.textContent).toBe('SUB-DECK MEDIA // FLOOR 2');
    expect(root.findByTestId('minimap-overlay-clearance')?.textContent).toBe('CLEARANCE 68%');

    // Toggle panel -> transparent preserving pan, zoom, and waypoint.
    overlay.zoomBy(1);
    const viewBefore = overlay.view();
    expect(overlay.mode()).toBe('panel');
    root.findByTestId('minimap-mode-toggle')?.click();
    expect(overlay.mode()).toBe('transparent');
    expect(root.getAttribute('data-mode')).toBe('transparent');
    expect(overlay.view()).toEqual(viewBefore);
    expect(waypoint).not.toBeNull();

    // Interactive legend toggles built-in and dynamic provider categories.
    for (const kind of ['enemy', 'elite', 'boss'])
      expect(root.findByTestId(`minimap-legend-${kind}`)).toBeNull();
    const dropBtn = root.findByTestId('minimap-legend-drop');
    expect(dropBtn).not.toBeNull();
    expect(dropBtn?.getAttribute('aria-pressed')).toBe('true');
    dropBtn?.click();
    expect(dropBtn?.getAttribute('aria-pressed')).toBe('false');
    expect(overlay.hiddenCategories().has('drop')).toBe(true);
    dropBtn?.click();
    expect(dropBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(overlay.hiddenCategories().has('drop')).toBe(false);

    // Dynamic provider legend button exists and disappears on dispose.
    expect(root.findByTestId('minimap-legend-bounty')).not.toBeNull();
    disposeProvider();
    overlay.syncLegend();
    expect(root.findByTestId('minimap-legend-bounty')).toBeNull();

    // Clicking revealed floor places and toggles custom pin; unrevealed or wall does nothing.
    const floorPos = hexToWorld(2, 2);
    const wallPos = hexToWorld(5, 5);
    const unrevealedPos = hexToWorld(10, 10);
    expect(overlay.placeAt(wallPos.x, wallPos.z)).toBe('none');
    expect(overlay.placeAt(unrevealedPos.x, unrevealedPos.z)).toBe('none');
    expect(overlay.placeAt(floorPos.x, floorPos.z)).toBe('set');
    expect(waypoint?.col).toBe(2);
    expect(waypoint?.row).toBe(2);
    expect(overlay.placeAt(floorPos.x, floorPos.z)).toBe('cleared');
    expect(waypoint).toBeNull();

    overlay.dispose();
  });
});
