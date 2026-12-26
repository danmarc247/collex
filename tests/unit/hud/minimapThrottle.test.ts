import { afterEach, describe, expect, test, vi } from 'vitest';
import { createMinimap, MINIMAP } from '../../../src/game/hud/minimap';
import { clearMapMarkerProviders, registerMapMarkerProvider } from '../../../src/game/hud/minimap/registry';
import { DEFAULT_SETTINGS, type HudState } from '../../../src/game/hud/state';

class FakeCtx2D {
  fillStyle = '';
  strokeStyle = '';
  lineWidth = 1;
  globalAlpha = 1;
  font = '';
  textAlign = '';
  textBaseline = '';
  imageSmoothingEnabled = true;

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
  arc(): void {}
  fill(): void {}
  stroke(): void {}
  fillText(): void {}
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
}

function installFakeDom() {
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

  vi.stubGlobal('document', fakeDocument);
  vi.stubGlobal('window', fakeWindow);
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
  vi.stubGlobal(
    'getComputedStyle',
    vi.fn(() => ({ getPropertyValue: () => '' })),
  );

  return { fakeWindow };
}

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
    me: { x: 4, z: 4, angle: 0 },
    azimuth: 0,
    dots: [],
    minimap: { rooms: [], crates: [], threats: [], packs: [] },
    barks: [],
    floats: [],
    loot: [],
    decay: 0,
    settings: { ...DEFAULT_SETTINGS, reducedMotion: false },
    fps: 60,
    ...overrides,
  };
}

afterEach(() => {
  clearMapMarkerProviders();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('corner radar smart dirty-check and idle throttling', () => {
  test('stationary idle frames with no pulsing markers skip redundant radar redraws (0 Hz)', () => {
    installFakeDom();
    let nowMs = 1000;
    const mm = createMinimap({ now: () => nowMs });
    const base = makeHudState();

    // First frame always paints.
    mm.update(base);
    expect(mm.stats().radar.count).toBe(1);

    // 60 stationary frames over 1 second with no pulsing elements -> zero extra radar paints.
    for (let i = 1; i <= 60; i++) {
      nowMs = 1000 + Math.round((i * 1000) / 60);
      mm.update(base);
    }
    expect(mm.stats().radar.count).toBe(1);

    mm.dispose?.();
  });

  test('stationary idle frames with pulsing elements skip redraws when reducedMotion is enabled', () => {
    installFakeDom();
    let nowMs = 1000;
    const mm = createMinimap({ now: () => nowMs });
    const base = makeHudState({
      settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
      dots: [{ x: 8, z: 4, kind: 'station', station: 'supervisor', guided: true }],
    });

    mm.update(base);
    expect(mm.stats().radar.count).toBe(1);

    for (let i = 1; i <= 30; i++) {
      nowMs += 60;
      mm.update(base);
    }
    expect(mm.stats().radar.count).toBe(1);

    mm.dispose?.();
  });

  test('moving the player or rotating the camera triggers a redraw once minRedrawMs elapses', () => {
    installFakeDom();
    let nowMs = 1000;
    const mm = createMinimap({ now: () => nowMs });

    mm.update(makeHudState({ me: { x: 4, z: 4, angle: 0 }, azimuth: 0 }));
    expect(mm.stats().radar.count).toBe(1);

    // Move within minRedrawMs -> throttled.
    nowMs += MINIMAP.minRedrawMs - 10;
    mm.update(makeHudState({ me: { x: 5, z: 4, angle: 0 }, azimuth: 0 }));
    expect(mm.stats().radar.count).toBe(1);

    // Once minRedrawMs elapses -> redraws immediately.
    nowMs += 10;
    mm.update(makeHudState({ me: { x: 5, z: 4, angle: 0 }, azimuth: 0 }));
    expect(mm.stats().radar.count).toBe(2);

    // Stationary again -> skipped.
    nowMs += 200;
    mm.update(makeHudState({ me: { x: 5, z: 4, angle: 0 }, azimuth: 0 }));
    expect(mm.stats().radar.count).toBe(2);

    // Camera azimuth rotation immediately triggers a redraw (since >= minRedrawMs elapsed since lastDraw).
    nowMs += 16;
    mm.update(makeHudState({ me: { x: 5, z: 4, angle: 0 }, azimuth: 0.4 }));
    expect(mm.stats().radar.count).toBe(3);

    // Player heading rotation after minRedrawMs triggers a redraw.
    nowMs += MINIMAP.minRedrawMs;
    mm.update(makeHudState({ me: { x: 5, z: 4, angle: 0.6 }, azimuth: 0.4 }));
    expect(mm.stats().radar.count).toBe(4);

    mm.dispose?.();
  });

  test('idle frames with a pulsing guided dot redraw at the reduced idle pulse cadence (~10-12 Hz)', () => {
    installFakeDom();
    let nowMs = 0;
    const mm = createMinimap({ now: () => nowMs });
    const guidedState = makeHudState({
      dots: [{ x: 8, z: 4, kind: 'station', station: 'supervisor', guided: true }],
    });

    mm.update(guidedState);
    expect(mm.stats().radar.count).toBe(1);

    // Advance 60 frames over 1000 ms while completely stationary.
    for (let i = 1; i <= 60; i++) {
      nowMs = Math.round((i * 1000) / 60);
      mm.update(guidedState);
    }

    const extraDraws = mm.stats().radar.count - 1;
    // At ~90 ms pulse bucket cadence over 1000 ms, expect ~10-12 redraws (well below 20 Hz active cap).
    expect(extraDraws).toBeGreaterThanOrEqual(9);
    expect(extraDraws).toBeLessThanOrEqual(13);

    mm.dispose?.();
  });

  test('level change, zoom change, waypoint change, resize, and pulsing provider markers trigger redraws', () => {
    const { fakeWindow } = installFakeDom();
    let nowMs = 1000;
    const mm = createMinimap({ now: () => nowMs });
    const base = makeHudState();

    mm.update(base);
    expect(mm.stats().radar.count).toBe(1);

    // Immediate zoom change redraws even without advancing clock.
    mm.zoomRadar(1);
    expect(mm.stats().radar.count).toBe(2);

    // Immediate waypoint change redraws on next update even without advancing clock.
    mm.setWaypoint({ col: 8, row: 8, x: 12, z: 12, source: 'custom' });
    mm.update(base);
    expect(mm.stats().radar.count).toBe(3);

    // Level change redraws immediately even without advancing clock.
    const nextLevel = makeHudState({ map: { ...base.map, rev: 2 } });
    mm.update(nextLevel);
    expect(mm.stats().radar.count).toBe(4);

    // Window resize invalidates radar and redraws immediately.
    fakeWindow.dispatchEvent(new Event('resize'));
    mm.update(nextLevel);
    expect(mm.stats().radar.count).toBe(5);

    // Pulsing provider marker keeps idle pulse alive at reduced cadence.
    const disposeProvider = registerMapMarkerProvider({
      id: 'pulse-test',
      label: 'Pulse',
      category: 'pulse',
      getMarkers: () => [{ id: 'p1', x: 6, z: 6, category: 'pulse', visibility: 'always', pulse: true }],
    });
    const afterReg = mm.stats().radar.count;
    nowMs += MINIMAP.idlePulseMs;
    mm.update(nextLevel);
    expect(mm.stats().radar.count).toBe(afterReg + 1);

    disposeProvider();
    mm.dispose?.();
  });
});
