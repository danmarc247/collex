import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { preloadLazyPanels } from '../../../src/game/hud/lazyPanelCache';

beforeAll(preloadLazyPanels);

import { createHubShortcutRegistry, type HubShortcutTarget } from '../../../src/game/contracts/hubShortcuts';
import {
  createCharacterInSlot,
  createEmptyRoster,
  getActiveSlot,
  loadRoster,
  type RosterStorageLike,
  saveRoster,
} from '../../../src/game/contracts/rosterStorage';
import {
  applyCalibrationBenchRespec,
  createHubInteractionRouter,
} from '../../../src/game/game/hubInteractionRouter';
import { createHud, createHudStore, type Hud, type OutpostPanelCallbacks } from '../../../src/game/hud';
import type { HudIntents, HudState } from '../../../src/game/hud/state';
import { CALIBRATION_BENCH_STYLE_TESTID } from '../../../src/game/hud/stations/calibrationBench';
import { createSim, destroySim } from '../../../src/sim/create';
import type { StationKind } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import {
  computeChassisProfileModifiers,
  getActiveChassisProfile,
  getActiveChassisProfileModifiers,
  getChassisRespecCost,
  syncChassisProfileStats,
} from '../../../src/sim/systems/chassisProfiles';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions, type SceneId } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Inventory, Run } from '../../../src/sim/world/traits';

class StubClassList {
  private readonly set = new Set<string>();
  contains(cls: string): boolean {
    return this.set.has(cls);
  }
  add(...classes: string[]): void {
    for (const c of classes) this.set.add(c);
  }
  remove(...classes: string[]): void {
    for (const c of classes) this.set.delete(c);
  }
  toggle(cls: string, force?: boolean): boolean {
    const on = force ?? !this.set.has(cls);
    if (on) this.set.add(cls);
    else this.set.delete(cls);
    return on;
  }
  toString(): string {
    return [...this.set].join(' ');
  }
}

class StubElement {
  tagName: string;
  nodeName: string;
  nodeType = 1;
  namespaceURI: string | null = 'http://www.w3.org/1999/xhtml';
  id = '';
  type = '';
  value = '';
  checked = false;
  tabIndex = -1;
  classList = new StubClassList();
  private _text = '';
  innerHTML = '';
  hidden = false;
  disabled = false;
  isConnected = true;
  offsetParent: StubElement | null = null;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  parentNode: StubElement | null = null;
  ownerDocument: StubDocument;
  width = 0;
  height = 0;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, { fn: (e: unknown) => void; capture: boolean }[]>();

  dataset: Record<string, string> = new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        const attrName = `data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
        return this.attrs.get(attrName);
      },
      set: (_target, prop: string, val: string) => {
        const attrName = `data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
        this.attrs.set(attrName, String(val));
        return true;
      },
    },
  );

  style: Record<string, unknown> = new Proxy(
    {
      getPropertyValue: (k: string) => this.styles.get(k) ?? '',
      setProperty: (k: string, v: string) => {
        this.styles.set(k, v);
      },
      removeProperty: (k: string) => {
        this.styles.delete(k);
      },
    } as Record<string, unknown>,
    {
      set: (obj, prop: string, val: unknown) => {
        this.styles.set(prop, String(val));
        obj[prop] = val;
        return true;
      },
      get: (obj, prop: string) => {
        if (prop in obj) return obj[prop];
        return this.styles.get(prop) ?? '';
      },
    },
  );

  constructor(tag: string, docRef: StubDocument, ns: string | null = 'http://www.w3.org/1999/xhtml') {
    this.tagName = ns === 'http://www.w3.org/2000/svg' ? tag : tag.toUpperCase();
    this.nodeName = this.tagName;
    this.namespaceURI = ns;
    this.ownerDocument = docRef;
    this.offsetParent = this.tagName === 'BODY' ? null : this;
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(val: string) {
    this.children = [];
    this._text = String(val ?? '');
  }

  get firstChild(): StubElement | null {
    return this.children[0] ?? null;
  }

  get nextSibling(): StubElement | null {
    if (!this.parentElement) return null;
    const idx = this.parentElement.children.indexOf(this);
    return idx >= 0 ? (this.parentElement.children[idx + 1] ?? null) : null;
  }

  compareDocumentPosition(other: StubElement): number {
    if (this === other) return 0;
    if (this.parentElement && this.parentElement === other.parentElement) {
      const a = this.parentElement.children.indexOf(this);
      const b = this.parentElement.children.indexOf(other);
      return a < b ? 4 : 2;
    }
    return 4;
  }

  get childNodes(): StubElement[] {
    return this.children;
  }

  set className(value: string) {
    this.attrs.set('class', value);
    this.classList = new StubClassList();
    for (const cls of value.split(/\s+/).filter(Boolean)) this.classList.toggle(cls, true);
  }

  get className(): string {
    return this.classList.toString();
  }

  setAttribute(name: string, value: string): void {
    const val = String(value);
    this.attrs.set(name, val);
    if (name === 'id') this.id = val;
    if (name === 'type') this.type = val;
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
    if (name === 'class') this.className = val;
  }

  setAttributeNS(_ns: string | null, name: string, value: string): void {
    this.setAttribute(name, value);
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name === 'hidden') this.hidden = false;
    if (name === 'disabled') this.disabled = false;
  }

  removeAttributeNS(_ns: string | null, name: string): void {
    this.removeAttribute(name);
  }

  appendChild<T extends StubElement>(child: T): T {
    if (child.parentElement) child.remove();
    child.parentElement = this;
    child.parentNode = this;
    child.isConnected = this.isConnected;
    this.children.push(child);
    return child;
  }

  insertBefore<T extends StubElement>(child: T, ref: StubElement | null): T {
    if (!ref) return this.appendChild(child);
    if (child.parentElement) child.remove();
    const idx = this.children.indexOf(ref);
    if (idx < 0) return this.appendChild(child);
    child.parentElement = this;
    child.parentNode = this;
    child.isConnected = this.isConnected;
    this.children.splice(idx, 0, child);
    return child;
  }

  removeChild<T extends StubElement>(child: T): T {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
      child.parentNode = null;
      child.isConnected = false;
    }
    return child;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this._text += n;
      } else {
        this.appendChild(n);
      }
    }
  }

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const child of [...this.children]) {
      child.parentElement = null;
      child.parentNode = null;
      child.isConnected = false;
    }
    this.children = [];
    this._text = '';
    this.append(...nodes);
  }

  remove(): void {
    if (this.parentElement) {
      this.parentElement.removeChild(this);
    }
    this.isConnected = false;
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    for (const child of this.children) {
      if (child.contains(target)) return true;
    }
    return false;
  }

  closest(selector: string): StubElement | null {
    let cur: StubElement | null = this;
    while (cur) {
      if (matchesSelector(cur, selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  focus(): void {
    this.ownerDocument.activeElement = this;
  }

  blur(): void {
    if (this.ownerDocument.activeElement === this) {
      this.ownerDocument.activeElement = this.ownerDocument.body;
    }
  }

  addEventListener(type: string, fn: (e: unknown) => void, opts?: boolean | { capture?: boolean }): void {
    const capture = typeof opts === 'boolean' ? opts : Boolean(opts?.capture);
    const list = this.listeners.get(type) ?? [];
    list.push({ fn, capture });
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: (e: unknown) => void, opts?: boolean | { capture?: boolean }): void {
    const capture = typeof opts === 'boolean' ? opts : Boolean(opts?.capture);
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(
      type,
      list.filter((entry) => !(entry.fn === fn && entry.capture === capture)),
    );
  }

  dispatchEvent(evt: Event & { target?: unknown }): boolean {
    if (!evt.target) {
      Object.defineProperty(evt, 'target', { value: this, configurable: true });
    }
    const chain: StubElement[] = [];
    let cur: StubElement | null = this;
    while (cur) {
      chain.push(cur);
      cur = cur.parentElement;
    }
    const runListeners = (el: StubElement, capture: boolean) => {
      for (const entry of [...(el.listeners.get(evt.type) ?? [])]) {
        if (entry.capture === capture) entry.fn(evt);
      }
    };
    let stopped = false;
    const origStop = evt.stopPropagation.bind(evt);
    evt.stopPropagation = () => {
      stopped = true;
      origStop();
    };
    for (let i = chain.length - 1; i >= 1 && !stopped; i--) {
      runListeners(chain[i] as StubElement, true);
    }
    if (!stopped) {
      for (const entry of [...(this.listeners.get(evt.type) ?? [])]) {
        entry.fn(evt);
      }
    }
    if (evt.bubbles) {
      for (let i = 1; i < chain.length && !stopped; i++) {
        runListeners(chain[i] as StubElement, false);
      }
    }
    return !evt.defaultPrevented;
  }

  click(): void {
    if (this.disabled) return;
    const evt = new Event('click', { bubbles: true, cancelable: true });
    if (this.isConnected) {
      this.ownerDocument.dispatchClickThroughDocument(this, evt);
    } else {
      this.dispatchEvent(evt);
    }
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const parts = selector
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const out: StubElement[] = [];
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (parts.some((p) => matchesSelector(child, p))) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }

  getClientRects(): DOMRect[] {
    return this.hidden ? [] : [{ width: 10, height: 10 } as DOMRect];
  }

  getBoundingClientRect(): DOMRect {
    return { left: 0, top: 0, right: 480, bottom: 480, width: 480, height: 480 } as DOMRect;
  }

  getAnimations(): Animation[] {
    return [];
  }

  getContext(kind: string): Record<string, unknown> | null {
    if (kind !== '2d') return null;
    const noop = () => {};
    return new Proxy(
      {
        createRadialGradient: () => ({ addColorStop: noop }),
        createLinearGradient: () => ({ addColorStop: noop }),
        measureText: () => ({ width: 0 }),
      } as Record<string, unknown>,
      {
        get: (target, prop: string) => (prop in target ? target[prop] : noop),
      },
    );
  }
}

function matchesSelector(el: StubElement, selector: string): boolean {
  const s = selector.trim();
  if (s === '[hidden]') return el.hidden;
  if (s.startsWith('.')) {
    const classes = s.slice(1).split('.');
    return classes.every((c) => el.classList.contains(c));
  }
  const attrMatch = s.match(/^\[([^=\]]+)=["']?([^"'\]]+)["']?\]$/);
  if (attrMatch) {
    return el.getAttribute(attrMatch[1] ?? '') === (attrMatch[2] ?? '');
  }
  if (s.startsWith('[')) {
    const base = s.split(':')[0] ?? '';
    const name = base.slice(1, -1);
    if (!el.hasAttribute(name)) return false;
    if (s.includes(':not([tabindex="-1"])') && el.getAttribute('tabindex') === '-1') return false;
    return true;
  }
  if (s.startsWith('button')) {
    if (el.tagName !== 'BUTTON') return false;
    if (s.includes(':not([disabled])') && el.disabled) return false;
    if (s.includes(':not([hidden])') && el.hidden) return false;
    return true;
  }
  if (s.startsWith('select')) return el.tagName === 'SELECT' && !el.disabled;
  if (s.startsWith('input')) return el.tagName === 'INPUT' && !el.disabled;
  return el.tagName.toUpperCase() === s.toUpperCase();
}

interface StubDocument extends EventTarget {
  documentElement: StubElement;
  activeElement: unknown;
  head: StubElement;
  body: StubElement;
  createElement: (tag: string) => StubElement;
  createElementNS: (ns: string, tag: string) => StubElement;
  querySelector: (selector: string) => StubElement | null;
  querySelectorAll: (selector: string) => StubElement[];
  dispatchClickThroughDocument: (target: StubElement, evt: Event) => void;
}

function createMemoryStorage(): RosterStorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, String(v));
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
}

function installDom(storage: RosterStorageLike = createMemoryStorage()) {
  const computedStyleStub = (el: StubElement) =>
    new Proxy(
      {
        getPropertyValue: (k: string) => (el.style.getPropertyValue as (name: string) => string)(k) ?? '',
        transform: 'none',
        opacity: '1',
      } as Record<string, unknown>,
      {
        get: (target, prop: string) => (prop in target ? target[prop] : ''),
      },
    );

  const win = Object.assign(new EventTarget(), {
    location: { search: '?test=1' },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    localStorage: storage,
    matchMedia: () => ({ matches: false }),
    getComputedStyle: computedStyleStub,
    HTMLElement: StubElement,
  });

  const docListeners = new Map<string, { fn: (e: unknown) => void; capture: boolean }[]>();
  const docTarget = new EventTarget();
  let activeEl: unknown = null;
  const doc: StubDocument = Object.assign(docTarget, {
    activeElement: null as unknown,
    head: null as unknown as StubElement,
    documentElement: null as unknown as StubElement,
    body: null as unknown as StubElement,
    createElement: (tag: string) => new StubElement(tag, doc),
    createElementNS: (ns: string, tag: string) => new StubElement(tag, doc, ns),
    querySelector: (selector: string) => doc.body.querySelector(selector) ?? doc.head.querySelector(selector),
    querySelectorAll: (selector: string) => [
      ...doc.head.querySelectorAll(selector),
      ...doc.body.querySelectorAll(selector),
    ],
    dispatchClickThroughDocument(target: StubElement, evt: Event) {
      Object.defineProperty(evt, 'target', { value: target, configurable: true });
      for (const entry of [...(docListeners.get('click') ?? [])]) {
        if (entry.capture) entry.fn(evt);
      }
      if (!evt.cancelBubble) {
        target.dispatchEvent(evt);
      }
      for (const entry of [...(docListeners.get('click') ?? [])]) {
        if (!entry.capture) entry.fn(evt);
      }
    },
  });
  const head = new StubElement('head', doc);
  const body = new StubElement('body', doc);
  doc.documentElement = new StubElement('html', doc);
  doc.documentElement.appendChild(head);
  doc.documentElement.appendChild(body);
  doc.head = head;
  doc.body = body;
  activeEl = body;

  Object.defineProperty(doc, 'activeElement', {
    get: () => activeEl,
    set: (el: unknown) => {
      activeEl = el;
    },
    configurable: true,
  });

  const origAdd = doc.addEventListener.bind(doc);
  const origRemove = doc.removeEventListener.bind(doc);
  doc.addEventListener = (
    type: string,
    fn: EventListenerOrEventListenerObject,
    opts?: boolean | AddEventListenerOptions,
  ) => {
    const capture = typeof opts === 'boolean' ? opts : Boolean(opts?.capture);
    const list = docListeners.get(type) ?? [];
    list.push({ fn: fn as (e: unknown) => void, capture });
    docListeners.set(type, list);
    origAdd(type, fn, opts);
  };
  doc.removeEventListener = (
    type: string,
    fn: EventListenerOrEventListenerObject,
    opts?: boolean | EventListenerOptions,
  ) => {
    const capture = typeof opts === 'boolean' ? opts : Boolean(opts?.capture);
    const list = docListeners.get(type) ?? [];
    docListeners.set(
      type,
      list.filter((entry) => !(entry.fn === fn && entry.capture === capture)),
    );
    origRemove(type, fn, opts);
  };

  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('getComputedStyle', computedStyleStub);
  vi.stubGlobal('HTMLElement', StubElement);
  vi.stubGlobal('Element', StubElement);
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  return { win, doc, head, body, docListeners, storage };
}

function dispatchKey(win: EventTarget, key: string): KeyboardEvent & { defaultPrevented: boolean } {
  const evt = new Event('keydown', { cancelable: true }) as KeyboardEvent & { key: string };
  Object.defineProperty(evt, 'key', { value: key });
  win.dispatchEvent(evt);
  return evt;
}

function mountTestHud(outpostCallbacks?: OutpostPanelCallbacks, storage = createMemoryStorage()) {
  const { win, doc, head, body, docListeners } = installDom(storage);
  const host = doc.createElement('div');
  body.append(host);
  const sounds: string[] = [];
  const flows: string[] = [];
  const store: StoreApi<HudState> = createHudStore();
  const intents: HudIntents = {
    command: vi.fn(),
    flow: (a) => flows.push(a),
    openStation: (s) => store.setState({ openStation: s }),
    toggleInventory: (open) => hud.toggleInventory(open),
    settings: vi.fn(),
    uiSound: (s) => sounds.push(s),
  };
  const hud: Hud = createHud(host as unknown as HTMLElement, store, intents, outpostCallbacks);
  const hudRoot = host.querySelector('[data-testid="hud-root"]') as StubElement;
  const backdrop = host.querySelector('[data-testid="dlg-backdrop"]') as StubElement;
  return {
    host,
    hudRoot,
    backdrop,
    store,
    hud,
    sounds,
    flows,
    win,
    doc,
    head,
    body,
    docListeners,
    storage,
  };
}

const activeSims: Sim[] = [];
function createTrackedSim(opts: Parameters<typeof createSim>[0]): Sim {
  const sim = createSim(opts);
  activeSims.push(sim);
  return sim;
}

afterEach(() => {
  while (activeSims.length > 0) {
    const sim = activeSims.pop();
    if (sim) destroySim(sim);
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Calibration Bench HUD mount & overlay mutual exclusion (src/game/hud/index.ts)', () => {
  test('mounts calibration-bench-panel hidden after backdrop, routes mutual exclusion, dismisses cleanly, and disposes', () => {
    const onClose = vi.fn();
    const m = mountTestHud({ calibration: { onClose } });

    try {
      const benchEl = m.host.querySelector('[data-testid="calibration-bench-panel"]') as StubElement | null;
      const stashEl = m.host.querySelector('[data-testid="stash-panel"]') as StubElement;
      expect(benchEl).not.toBeNull();
      expect(benchEl?.hidden).toBe(true);

      const backdropIdx = m.hudRoot.children.indexOf(m.backdrop);
      expect(backdropIdx).toBeGreaterThanOrEqual(0);
      expect(m.hudRoot.children.indexOf(benchEl as StubElement)).toBeGreaterThan(backdropIdx);

      // Outside playing flow, toggleCalibrationBench(true) does not open
      m.hud.toggleCalibrationBench(true);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(benchEl?.hidden).toBe(true);

      // Inside playing flow, opens mutually exclusively with other outpost panels and overlayMachine
      m.store.setState({ flow: 'playing' });
      m.hud.toggleStash(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('stash');
      expect(stashEl.hidden).toBe(false);

      m.hud.toggleCalibrationBench(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('calibration');
      expect(stashEl.hidden).toBe(true);
      expect(benchEl?.hidden).toBe(false);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('calibration');
      expect(m.backdrop.hidden).toBe(false);
      expect(m.hud.capturesInput()).toBe(true);

      // Opening inventory closes calibration bench cleanly
      m.hud.toggleInventory(true);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(benchEl?.hidden).toBe(true);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('inventory');

      // Re-opening calibration bench closes inventory
      m.hud.toggleCalibrationBench(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('calibration');
      expect(benchEl?.hidden).toBe(false);
      expect(m.host.querySelector('[data-testid="inventory-panel"]')?.hidden).toBe(true);

      // Close button dismisses cleanly
      m.sounds.length = 0;
      m.host.querySelector('[data-testid="calibration-close-btn"]')?.click();
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(benchEl?.hidden).toBe(true);
      expect(m.backdrop.hidden).toBe(true);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(m.sounds.filter((s) => s === 'close')).toHaveLength(1);

      // Escape dismisses with focus restore
      const trigger = m.doc.createElement('button');
      m.body.append(trigger);
      trigger.focus();
      m.hud.toggleCalibrationBench(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('calibration');

      m.sounds.length = 0;
      const esc = dispatchKey(m.win, 'Escape');
      expect(esc.defaultPrevented).toBe(true);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(onClose).toHaveBeenCalledTimes(2);
      expect(m.doc.activeElement).toBe(trigger);

      // Backdrop click dismisses
      m.hud.toggleCalibrationBench(true);
      m.backdrop.click();
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(onClose).toHaveBeenCalledTimes(3);
    } finally {
      m.hud.dispose();
    }

    expect(m.host.querySelector('[data-testid="calibration-bench-panel"]')).toBeNull();
    expect(m.head.querySelectorAll(`[data-testid="${CALIBRATION_BENCH_STYLE_TESTID}"]`)).toHaveLength(0);
  });
});

function setRunState(sim: Sim, patch: Partial<{ level: number; scene: SceneId }>): void {
  const run = sim.world.get(Run);
  if (!run) throw new Error('missing Run trait');
  sim.world.set(Run, { ...run, ...patch });
  if (patch.level !== undefined) {
    syncChassisProfileStats(sim);
  }
}

function getInv(sim: Sim) {
  const inv = sim.world.get(Inventory);
  if (!inv) throw new Error('missing Inventory trait');
  return inv;
}

describe('Live Calibration Bench routing via Hub [C] shortcut & Dr. Maren Solis (src/game/hud/hubInteractionRouter.ts)', () => {
  test('Hub [C] shortcut and Dr. Maren Solis (gaffer) interaction open Calibration Bench and handle unread Ink dialogue handoff', () => {
    const storage = createMemoryStorage();
    saveRoster(
      createCharacterInSlot(createEmptyRoster(), 0, {
        callsign: 'K-04',
        chassisProfile: 'vanguard_breacher',
        unitLevel: 8,
      }),
      storage,
    );
    const m = mountTestHud(undefined, storage);
    const sim = createTrackedSim({ seed: 7, scene: 'hub' });

    setRunState(sim, { level: 8 });
    const inv = getInv(sim);
    inv.currencies.scrip = 125;

    let activeConversation = false;
    const openedStations: StationKind[] = [];
    const seenBeatIds = new Set<string>();
    const clearedZones = new Set<string>();

    try {
      m.store.setState({ flow: 'playing' });

      const router = createHubInteractionRouter({
        sim,
        hud: m.hud,
        openStationPanel: (station) => {
          openedStations.push(station);
          m.store.setState({ openStation: station });
        },
        seenBeatIds,
        clearedZones,
        greetOperator: (_station, knot) => {
          // A plain greeting is one spoken line; only a talk asks something back.
          if (!knot?.startsWith('greet_')) activeConversation = true;
        },
        hasActiveConversation: () => activeConversation,
        onPlayAudio: (sound) => m.sounds.push(sound),
        storage,
      });

      const shortcuts = createHubShortcutRegistry({
        isHubActive: () => sim.level.theme === 'hub',
        isInputCaptured: () => m.hud.capturesInput() || m.store.getState().flow !== 'playing',
        onTrigger: (target: HubShortcutTarget) => router.handleShortcutTarget(target),
      });
      shortcuts.register({
        id: 'hub-merchant',
        label: 'Pell Hargreave / Vendor',
        code: 'KeyV',
        target: 'merchant',
      });
      shortcuts.register({
        id: 'hub-gaffer',
        label: 'Dr. Maren Solis / Calibration',
        code: 'KeyG',
        target: 'gaffer',
      });

      // 1. First [C] press plays unread Maren arrival beat first, then hands off to Calibration Bench once dialogue closes
      expect(shortcuts.handleKeyDown({ code: 'KeyG' })).toBe(true);
      expect(seenBeatIds.has('gaffer_rig_calibration')).toBe(true);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(openedStations).toEqual([]);

      router.syncConversationHandoff({ lines: [{ speaker: 'solis', line: 'Hold still.' }], choices: [] });
      activeConversation = false;
      router.syncConversationHandoff(null);

      expect(m.hud.getActiveOutpostPanel()).toBe('calibration');
      expect(m.host.querySelector('[data-testid="calibration-unit-level"]')?.textContent).toBe('UNIT LV 8');
      expect(m.host.querySelector('[data-testid="calibration-scrip"]')?.textContent).toBe('SCRIP: 125');
      expect(m.host.querySelector('[data-testid="calibration-cost-badge"]')?.textContent).toBe(
        'FREE (<= LV 10)',
      );
      expect(openedStations).toEqual([]);

      // Dismiss and re-trigger via direct Dr. Maren Solis ('gaffer') interaction -> opens Calibration Bench immediately
      m.host.querySelector('[data-testid="calibration-close-btn"]')?.click();
      expect(m.hud.getActiveOutpostPanel()).toBeNull();

      router.openHubStation('gaffer', false);
      expect(m.hud.getActiveOutpostPanel()).toBe('calibration');
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('calibration');
      expect(openedStations).toEqual([]);

      // [C] is ignored while Calibration Bench captures input
      expect(shortcuts.handleKeyDown({ code: 'KeyG' })).toBe(false);

      // [V] still routes Pell Hargreave to stationPanel when Calibration Bench is closed
      m.host.querySelector('[data-testid="calibration-close-btn"]')?.click();
      seenBeatIds.add('merchant_arrival');
      expect(shortcuts.handleKeyDown({ code: 'KeyV' })).toBe(true);
      expect(openedStations).toEqual(['merchant']);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();

      shortcuts.dispose();
    } finally {
      m.hud.dispose();
    }
  });

  test('free respec at Unit Level <= 10 deducts 0 Scrip, switches active profile, syncs sim.p.stats, and persists rosterStorage', () => {
    const storage = createMemoryStorage();
    saveRoster(
      createCharacterInSlot(createEmptyRoster(), 0, {
        callsign: 'K-04',
        chassisProfile: 'vanguard_breacher',
        unitLevel: 10,
      }),
      storage,
    );
    const m = mountTestHud(undefined, storage);
    const sim = createTrackedSim({ seed: 7, scene: 'hub' });
    const internal = sim as unknown as SimInternal;
    setRunState(sim, { level: 10 });
    const inv = getInv(sim);
    inv.currencies.scrip = 50;

    const scripUpdates: number[] = [];

    try {
      m.store.setState({ flow: 'playing' });
      const router = createHubInteractionRouter({
        sim,
        hud: m.hud,
        openStationPanel: vi.fn(),
        seenBeatIds: new Set(['gaffer_rig_calibration']),
        onScripChanged: (cur) => scripUpdates.push(cur.scrip),
        onPlayAudio: (s) => m.sounds.push(s),
        storage,
      });

      router.openHubStation('gaffer', true);
      expect(m.hud.getActiveOutpostPanel()).toBe('calibration');
      expect(getActiveChassisProfile(sim)).toBe('vanguard_breacher');
      const vanguardStagger = internal.p.stats.staggerPct ?? 0;
      const baseCooldown = internal.p.stats.cooldownPct ?? 0;
      const baseAttackSpeed = internal.p.stats.attackSpeedPct ?? 0;

      m.host.querySelector('[data-testid="calibration-profile-arc_technician"]')?.click();
      m.host.querySelector('[data-testid="calibration-apply-btn"]')?.click();

      // Free <= Lv 10: 0 Scrip deducted
      expect(getChassisRespecCost(10)).toBe(0);
      expect(inv.currencies.scrip).toBe(50);
      expect(scripUpdates).toEqual([50]);

      // Sim active profile & stats updated
      const vanguardMods = computeChassisProfileModifiers('vanguard_breacher', 10);
      const arcMods = computeChassisProfileModifiers('arc_technician', 10);
      expect(getActiveChassisProfile(sim)).toBe('arc_technician');
      expect(getActiveChassisProfileModifiers(sim).activeMidPerkId).toBe('conductive_relay');
      expect(internal.p.stats.staggerPct ?? 0).toBe(vanguardStagger - (vanguardMods.stats.staggerPct ?? 0));
      expect(internal.p.stats.cooldownPct ?? 0).toBe(baseCooldown + (arcMods.stats.cooldownPct ?? 0));
      expect(internal.p.stats.attackSpeedPct ?? 0).toBe(
        baseAttackSpeed + (arcMods.stats.attackSpeedPct ?? 0),
      );

      // RosterStorage synced
      expect(getActiveSlot(loadRoster(storage))?.chassisProfile).toBe('arc_technician');
      expect(m.host.querySelector('[data-testid="calibration-active-profile"]')?.textContent).toContain(
        'Arc Technician',
      );
      expect(m.sounds).toContain('equip');
    } finally {
      m.hud.dispose();
    }
  });

  test('paid respec at Unit Level > 10 deducts getChassisRespecCost(unitLevel) Scrip, blocks insufficient funds, and refuses outside hub', () => {
    const storage = createMemoryStorage();
    saveRoster(
      createCharacterInSlot(createEmptyRoster(), 1, {
        callsign: 'K-04',
        chassisProfile: 'arc_technician',
        unitLevel: 14,
      }),
      storage,
    );
    const m = mountTestHud(undefined, storage);
    const sim = createTrackedSim({ seed: 7, scene: 'hub' });
    const internal = sim as unknown as SimInternal;
    const inv = getInv(sim);
    const expectedCost = getChassisRespecCost(14); // 40 + (14 - 10) * 15 = 100
    expect(expectedCost).toBe(100);

    try {
      m.store.setState({ flow: 'playing' });
      const persistSpy = vi.fn();
      const scripUpdates: number[] = [];
      const router = createHubInteractionRouter({
        sim,
        hud: m.hud,
        openStationPanel: vi.fn(),
        seenBeatIds: new Set(['gaffer_rig_calibration']),
        onScripChanged: (cur) => scripUpdates.push(cur.scrip),
        onPersist: persistSpy,
        onPlayAudio: (s) => m.sounds.push(s),
        storage,
      });

      // Set initial sim profile to arc_technician cleanly at free level 1, then raise to level 14
      setRunState(sim, { level: 1 });
      expect(applyCalibrationBenchRespec({ sim, profileId: 'arc_technician', storage }).ok).toBe(true);
      setRunState(sim, { level: 14 });
      inv.currencies.scrip = 80;

      router.openHubStation('gaffer', true);
      expect(m.host.querySelector('[data-testid="calibration-cost-badge"]')?.textContent).toBe('100 SCRIP');

      m.host.querySelector('[data-testid="calibration-profile-optic_marksman"]')?.click();
      const applyBtn = m.host.querySelector('[data-testid="calibration-apply-btn"]') as StubElement;
      expect(applyBtn.disabled).toBe(true);
      applyBtn.click();
      expect(getActiveChassisProfile(sim)).toBe('arc_technician');
      expect(inv.currencies.scrip).toBe(80);
      expect(router.applyChassisRespec('optic_marksman')).toMatchObject({
        ok: false,
        reason: 'insufficient_funds',
        scripCost: 100,
      });

      // Grant sufficient Scrip (250 >= 100) and apply respec
      inv.currencies.scrip = 250;
      router.openHubStation('gaffer', true);
      m.host.querySelector('[data-testid="calibration-profile-optic_marksman"]')?.click();
      expect(applyBtn.disabled).toBe(false);
      applyBtn.click();

      expect(inv.currencies.scrip).toBe(150);
      expect(scripUpdates).toContain(150);
      expect(getActiveChassisProfile(sim)).toBe('optic_marksman');
      expect(internal.p.stats.critPct ?? 0).toBeGreaterThanOrEqual(10);
      expect(internal.p.stats.critDamagePct ?? 0).toBeGreaterThanOrEqual(20);
      expect(getActiveSlot(loadRoster(storage))?.chassisProfile).toBe('optic_marksman');
      expect(m.host.querySelector('[data-testid="calibration-scrip"]')?.textContent).toBe('SCRIP: 150');
      expect(persistSpy).toHaveBeenCalledTimes(1);

      // Outside hub: cannot open or apply respec
      setRunState(sim, { scene: 'tenement' });
      m.hud.toggleCalibrationBench(false);
      expect(applyCalibrationBenchRespec({ sim, profileId: 'vanguard_breacher', storage })).toMatchObject({
        ok: false,
        reason: 'outside_hub',
      });
      expect(getActiveChassisProfile(sim)).toBe('optic_marksman');
      expect(inv.currencies.scrip).toBe(150);
    } finally {
      m.hud.dispose();
    }
  });

  test('step() executes respec_chassis command deterministically with hub, scrip, and stat enforcement', () => {
    const sim = createTrackedSim({ seed: 7, scene: 'hub' });
    const internal = sim as unknown as SimInternal;
    const inv = getInv(sim);

    // 1. Free respec at level 10 via direct step() command
    setRunState(sim, { level: 10 });
    inv.currencies.scrip = 50;
    const vanguardStagger = internal.p.stats.staggerPct ?? 0;
    const baseCooldown = internal.p.stats.cooldownPct ?? 0;
    const vanguardMods = computeChassisProfileModifiers('vanguard_breacher', 10);
    const arcMods = computeChassisProfileModifiers('arc_technician', 10);

    const actions = noActions();
    actions.commands.push({ type: 'respec_chassis', profileId: 'arc_technician' });
    step(sim, actions);

    expect(actions.commands).toHaveLength(0);
    expect(getActiveChassisProfile(sim)).toBe('arc_technician');
    expect(inv.currencies.scrip).toBe(50);
    expect(internal.p.stats.staggerPct ?? 0).toBe(vanguardStagger - (vanguardMods.stats.staggerPct ?? 0));
    expect(internal.p.stats.cooldownPct ?? 0).toBe(baseCooldown + (arcMods.stats.cooldownPct ?? 0));

    // 2. Insufficient scrip at level 14 is ignored cleanly
    setRunState(sim, { level: 14 });
    inv.currencies.scrip = 99; // cost is 100
    actions.commands.push({ type: 'respec_chassis', profileId: 'optic_marksman' });
    step(sim, actions);
    expect(getActiveChassisProfile(sim)).toBe('arc_technician');
    expect(inv.currencies.scrip).toBe(99);

    // 3. Sufficient scrip at level 14 deducts cost and switches profile
    inv.currencies.scrip = 150;
    actions.commands.push({ type: 'respec_chassis', profileId: 'optic_marksman' });
    step(sim, actions);
    expect(getActiveChassisProfile(sim)).toBe('optic_marksman');
    expect(inv.currencies.scrip).toBe(50);
    expect(internal.p.stats.critPct ?? 0).toBeGreaterThanOrEqual(10);

    // 4. Outside hub is ignored cleanly
    setRunState(sim, { scene: 'tenement' });
    actions.commands.push({ type: 'respec_chassis', profileId: 'vanguard_breacher' });
    step(sim, actions);
    expect(getActiveChassisProfile(sim)).toBe('optic_marksman');
    expect(inv.currencies.scrip).toBe(50);
  });
});
