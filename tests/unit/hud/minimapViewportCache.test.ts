import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Waypoint } from '../../../src/game/hud/minimap/data';
import {
  GEOMETRY,
  overlaySize,
  panBy,
  pixelToWorld,
  zoomAbout,
} from '../../../src/game/hud/minimap/geometry';
import { createOverlay, type OverlayInput } from '../../../src/game/hud/minimap/overlay';
import type { FogLayer } from '../../../src/game/hud/minimap/staticLayer';
import { DEFAULT_SETTINGS, type HudState } from '../../../src/game/hud/state';

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function makeFakeHudState(): HudState {
  return {
    flow: 'playing',
    scene: 'tenement',
    place: 'TEST',
    depth: 1,
    hp: 100,
    hpMax: 100,
    energy: 100,
    energyMax: 100,
    compliance: 0,
    friction: 0,
    streak: 0,
    stims: 0,
    currencies: { scrip: 0, tokens: 0, scrap: 0 },
    kills: 0,
    items: [],
    equipped: {
      weapon: null,
      armor: null,
      charm: null,
      module: null,
    },
    sheet: {} as HudState['sheet'],
    prompt: null,
    openStation: null,
    stock: {
      merchant: [],
      gaffer: [],
      supervisor: [],
      gamblePrice: 0,
      stimPrice: 0,
    },
    telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0 },
    map: { w: 16, h: 16, tiles: new Uint8Array(256), rev: 1 },
    me: { x: 12, z: 18, angle: 0 },
    azimuth: 0,
    dots: [],
    barks: [],
    floatTexts: [],
    alerts: [],
    banner: null,
    settings: { ...DEFAULT_SETTINGS },
    collapse: { phase: 'idle', timerSec: 0, maxSec: 0 },
    enemyBars: [],
    lootLabels: [],
    mission: null,
    debugFlags: {},
  } as unknown as HudState;
}

function makeOverlayInput(): OverlayInput {
  return {
    s: makeFakeHudState(),
    feed: { rooms: [], crates: [], threats: [], packs: [] },
    trail: { xs: [], zs: [] },
    pulse: 0.5,
  };
}

function makeFog(): FogLayer {
  return {
    canvas: null,
    viewCanvas: null,
    ppm: 6,
    rev: 1,
    visits: {
      count: () => ({ visited: 0, total: 0 }),
      record: () => false,
      reset: () => {},
    } as unknown as FogLayer['visits'],
    paints: { count: 0, ms: 0 },
    fovCost: { count: 0, ms: 0 },
    reset: () => {},
    update: () => {},
    isRevealed: () => true,
    isVisible: () => true,
    isFloor: () => true,
  };
}

function installOverlayDom(initialRect: Rect) {
  let rect = { ...initialRect };
  const getBoundingClientRect = vi.fn(() => ({ ...rect }));

  class StubElement {
    tagName: string;
    className = '';
    textContent = '';
    hidden = false;
    width = 0;
    height = 0;
    style: Record<string, string> = {};
    attrs = new Map<string, string>();
    children: StubElement[] = [];
    private listeners = new Map<string, Array<(e: unknown) => void>>();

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
    append(...nodes: (StubElement | string)[]): void {
      for (const n of nodes) {
        if (typeof n !== 'string') this.children.push(n);
      }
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
    getContext(): null {
      return null;
    }
    focus(): void {}
    blur(): void {}
    setPointerCapture(): void {}
    getBoundingClientRect(): Rect {
      if (this.attrs.get('data-testid') === 'minimap-overlay-canvas') {
        return getBoundingClientRect();
      }
      return { left: 0, top: 0, width: 0, height: 0 };
    }
  }

  const winTarget = new EventTarget();
  const fakeWindow = {
    innerWidth: 1200,
    innerHeight: 800,
    devicePixelRatio: 1,
    addEventListener: winTarget.addEventListener.bind(winTarget),
    removeEventListener: winTarget.removeEventListener.bind(winTarget),
    dispatchEvent: winTarget.dispatchEvent.bind(winTarget),
  };

  const fakeDocument = {
    activeElement: null as unknown,
    createElement: (tag: string) => new StubElement(tag),
  };

  const roObserve = vi.fn();
  const roDisconnect = vi.fn();
  class MockResizeObserver {
    observe = roObserve;
    disconnect = roDisconnect;
    unobserve = vi.fn();
  }

  vi.stubGlobal('document', fakeDocument);
  vi.stubGlobal('window', fakeWindow);
  vi.stubGlobal('ResizeObserver', MockResizeObserver);

  return {
    getBoundingClientRect,
    setRect(next: Rect) {
      rect = { ...next };
    },
    fakeWindow,
    roObserve,
    roDisconnect,
  };
}

function pointerEvt(type: string, clientX: number, clientY: number, pointerId = 1) {
  return {
    type,
    button: 0,
    pointerId,
    clientX,
    clientY,
    preventDefault: vi.fn(),
  };
}

function wheelEvt(deltaY: number, clientX: number, clientY: number) {
  return {
    type: 'wheel',
    deltaY,
    clientX,
    clientY,
    preventDefault: vi.fn(),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('minimap overlay viewport cache', () => {
  test('steady-state pointermove and wheel events trigger zero getBoundingClientRect() calls', () => {
    const size = overlaySize(1200, 800);
    const dom = installOverlayDom({ left: 100, top: 80, width: size, height: size });
    let waypoint: Waypoint | null = null;
    const overlay = createOverlay({
      fog: makeFog(),
      getWaypoint: () => waypoint,
      setWaypoint: (w) => {
        waypoint = w;
      },
      onClose: () => {},
    });
    overlay.setMapBounds(100, 100);

    // Measured once when createViewportCache initializes.
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(1);
    dom.getBoundingClientRect.mockClear();

    // Opening the overlay invalidates the cache without forcing layout during setOpen itself.
    overlay.setOpen(true, makeOverlayInput());
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(0);

    const canvas = overlay.canvas as unknown as {
      dispatchEvent(e: Record<string, unknown>): boolean;
    };

    // First pointerdown refreshes cached bounds once.
    const startClientX = 100 + size / 2;
    const startClientY = 80 + size / 2;
    canvas.dispatchEvent(pointerEvt('pointerdown', startClientX, startClientY));
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(1);
    dom.getBoundingClientRect.mockClear();

    // 100 pointermove drag events must not call getBoundingClientRect().
    let expectedView = overlay.view();
    let downX = size / 2;
    let downY = size / 2;
    let simDragging = false;
    for (let i = 1; i <= 100; i++) {
      const cx = startClientX + i * 2;
      const cy = startClientY + i;
      canvas.dispatchEvent(pointerEvt('pointermove', cx, cy));
      const qx = size / 2 + i * 2;
      const qy = size / 2 + i;
      if (!simDragging && Math.hypot(qx - downX, qy - downY) > GEOMETRY.clickSlop) {
        simDragging = true;
      }
      if (simDragging) {
        expectedView = panBy(expectedView, qx - downX, qy - downY);
        downX = qx;
        downY = qy;
      }
    }
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(0);
    expect(overlay.view().cx).toBeCloseTo(expectedView.cx, 6);
    expect(overlay.view().cz).toBeCloseTo(expectedView.cz, 6);

    canvas.dispatchEvent(pointerEvt('pointerup', startClientX + 200, startClientY + 100));
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(0);

    // Steady-state wheel zoom events about an off-center point trigger zero getBoundingClientRect() calls.
    const wheelX = 100 + size * 0.25;
    const wheelY = 80 + size * 0.75;
    const viewBeforeZoom = overlay.view();
    canvas.dispatchEvent(wheelEvt(-120, wheelX, wheelY));
    canvas.dispatchEvent(wheelEvt(120, wheelX, wheelY));
    canvas.dispatchEvent(wheelEvt(-120, wheelX, wheelY));
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(0);

    // Verify zoom-about math used the cached rect offsets (left=100, top=80).
    const stepAfterUp = zoomAbout(viewBeforeZoom, overlay.view().ppm, size * 0.25, size * 0.75);
    expect(overlay.view().ppm).toBeCloseTo(stepAfterUp.ppm, 6);
    expect(overlay.view().cx).toBeCloseTo(stepAfterUp.cx, 6);
    expect(overlay.view().cz).toBeCloseTo(stepAfterUp.cz, 6);

    overlay.dispose();
  });

  test('invalidates bounds when reopened and converts click coordinates into waypoint', () => {
    const size = overlaySize(1200, 800);
    const dom = installOverlayDom({ left: 0, top: 0, width: 0, height: 0 });
    let waypoint: Waypoint | null = null;
    const overlay = createOverlay({
      fog: makeFog(),
      getWaypoint: () => waypoint,
      setWaypoint: (w) => {
        waypoint = w;
      },
      onClose: () => {},
    });
    overlay.setMapBounds(100, 100);
    dom.getBoundingClientRect.mockClear();

    // Overlay opens with real laid-out bounds.
    dom.setRect({ left: 240, top: 120, width: size, height: size });
    overlay.setOpen(true, makeOverlayInput());
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(0);

    const canvas = overlay.canvas as unknown as {
      dispatchEvent(e: Record<string, unknown>): boolean;
    };

    // Click at local (size * 0.75, size * 0.25).
    const clickClientX = 240 + size * 0.75;
    const clickClientY = 120 + size * 0.25;
    const expectedWorld = pixelToWorld(overlay.view(), size * 0.75, size * 0.25);

    canvas.dispatchEvent(pointerEvt('pointerdown', clickClientX, clickClientY));
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(1);
    dom.getBoundingClientRect.mockClear();

    canvas.dispatchEvent(pointerEvt('pointerup', clickClientX, clickClientY));
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(0);
    const wp = waypoint as { x: number; z: number } | null;
    expect(wp).not.toBeNull();
    // The pin snaps to the middle of the hexagon under the pointer.
    expect(Math.hypot((wp?.x ?? 0) - expectedWorld.x, (wp?.z ?? 0) - expectedWorld.z)).toBeLessThan(1);

    // Close and reopen after bounds move: reopening invalidates so next wheel picks up new rect.
    overlay.setOpen(false, null);
    dom.setRect({ left: 300, top: 150, width: size, height: size });
    overlay.setOpen(true, makeOverlayInput());
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(0);

    const beforeWheel = overlay.view();
    canvas.dispatchEvent(wheelEvt(-120, 300 + size * 0.25, 150 + size * 0.25));
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(1);

    const expectedAfterWheel = zoomAbout(beforeWheel, overlay.view().ppm, size * 0.25, size * 0.25);
    expect(overlay.view().cx).toBeCloseTo(expectedAfterWheel.cx, 6);
    expect(overlay.view().cz).toBeCloseTo(expectedAfterWheel.cz, 6);

    overlay.dispose();
  });

  test('dispose disconnects ResizeObserver and stops window resize invalidation', () => {
    const size = overlaySize(1200, 800);
    const dom = installOverlayDom({ left: 100, top: 80, width: size, height: size });
    const overlay = createOverlay({
      fog: makeFog(),
      getWaypoint: () => null,
      setWaypoint: () => {},
      onClose: () => {},
    });
    overlay.setOpen(true, makeOverlayInput());

    const canvas = overlay.canvas as unknown as {
      dispatchEvent(e: Record<string, unknown>): boolean;
    };
    canvas.dispatchEvent(pointerEvt('pointerdown', 100 + size / 2, 80 + size / 2));
    canvas.dispatchEvent(pointerEvt('pointerup', 100 + size / 2, 80 + size / 2));
    dom.getBoundingClientRect.mockClear();

    overlay.dispose();
    expect(dom.roDisconnect).toHaveBeenCalledTimes(1);

    // Window resize/scroll after dispose must not invalidate or trigger getBoundingClientRect().
    dom.fakeWindow.dispatchEvent(new Event('resize'));
    dom.fakeWindow.dispatchEvent(new Event('scroll'));
    canvas.dispatchEvent(wheelEvt(-120, 100 + size / 2, 80 + size / 2));
    expect(dom.getBoundingClientRect).toHaveBeenCalledTimes(0);
  });
});
