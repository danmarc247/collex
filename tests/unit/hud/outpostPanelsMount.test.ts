import { afterEach, describe, expect, test, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud, type OutpostPanelCallbacks } from '../../../src/game/hud';
import type { StashPanelViewModel } from '../../../src/game/hud/stashPanel';
import type { HudIntents, HudState } from '../../../src/game/hud/state';
import { createEmptyLoadouts } from '../../../src/sim/economy/loadouts';
import { createEmptyStash, quickPrepSummary } from '../../../src/sim/economy/stash';
import { starterInventory } from '../../../src/sim/items';
import { buildHub } from '../../../src/sim/level/hub';
import {
  getOutpost04StationStandard,
  isLegacyOutpost04StationReplaced,
  OUTPOST_04_STATION_STANDARD,
  PROJECTION_SANCTUARY,
} from '../../../src/sim/level/hubs/projection_sanctuary';
import { LevelSchema } from '../../../src/sim/level/schema';
import {
  createDebriefTracker,
  type DebriefBeaconsSnapshot,
  type HubTelemetryWall,
  snapshotDebriefBeacons,
} from '../../../src/sim/npc/hubProgression';
import { createRng } from '../../../src/sim/rng';
import { createHubBountiesState } from '../../../src/sim/systems/hubBounties';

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

function installDom() {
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
  return { win, doc, head, body, docListeners };
}

function dispatchKey(win: EventTarget, key: string): KeyboardEvent & { defaultPrevented: boolean } {
  const evt = new Event('keydown', { cancelable: true }) as KeyboardEvent & { key: string };
  Object.defineProperty(evt, 'key', { value: key });
  win.dispatchEvent(evt);
  return evt;
}

function mountTestHud(outpostCallbacks?: OutpostPanelCallbacks) {
  const { win, doc, head, body, docListeners } = installDom();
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
  return { host, hudRoot, backdrop, store, hud, sounds, flows, win, doc, head, body, docListeners };
}

function makeStashViewModel(): StashPanelViewModel {
  const inv = starterInventory(createRng(7));
  inv.currencies.scrip = 420;
  inv.stims = 1;
  return {
    stash: createEmptyStash(),
    presets: createEmptyLoadouts(),
    quickPrep: quickPrepSummary(inv, { level: 2, activeAilments: ['burn'] }),
    bulkScrap: null,
    scrip: 420,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Outpost-04 station standardization (Decision A4)', () => {
  test('maps legacy vending/proptable/dubbing slots to Stash Locker & Proving Bay Target Console without breaking LevelSchema', () => {
    const level = buildHub(7, 0);
    expect(LevelSchema.safeParse(level).success).toBe(true);
    expect(PROJECTION_SANCTUARY.id).toBe('projection_sanctuary');

    expect(OUTPOST_04_STATION_STANDARD.vending.role).toBe('stash_locker');
    expect(OUTPOST_04_STATION_STANDARD.vending.panelTarget).toBe('stashPanel');
    expect(OUTPOST_04_STATION_STANDARD.vending.replacesLegacyKind).toBe('vending');
    expect(OUTPOST_04_STATION_STANDARD.vending.displayLabel).toContain('STASH LOCKER');

    expect(OUTPOST_04_STATION_STANDARD.proptable.role).toBe('stash_locker');
    expect(OUTPOST_04_STATION_STANDARD.proptable.panelTarget).toBe('stashPanel');
    expect(OUTPOST_04_STATION_STANDARD.proptable.replacesLegacyKind).toBe('proptable');

    expect(OUTPOST_04_STATION_STANDARD.dubbing.role).toBe('proving_target_console');
    expect(OUTPOST_04_STATION_STANDARD.dubbing.panelTarget).toBe('provingConsole');
    expect(OUTPOST_04_STATION_STANDARD.dubbing.replacesLegacyKind).toBe('dubbing');
    expect(OUTPOST_04_STATION_STANDARD.dubbing.displayLabel).toContain('PROVING BAY');

    expect(getOutpost04StationStandard('supervisor').panelTarget).toBe('hubBountyPanel');
    expect(isLegacyOutpost04StationReplaced('vending')).toBe(true);
    expect(isLegacyOutpost04StationReplaced('proptable')).toBe(true);
    expect(isLegacyOutpost04StationReplaced('dubbing')).toBe(true);
    expect(isLegacyOutpost04StationReplaced('merchant')).toBe(false);
    expect(isLegacyOutpost04StationReplaced('gaffer')).toBe(false);
  });
});

describe('HUD Outpost-04 panels mount & routing (src/game/hud/index.ts)', () => {
  test('mounts stashPanel, hubBountyPanel, and telemetryWallPanel hidden inside hud-root after backdrop and disposes cleanly', () => {
    const m = mountTestHud();
    try {
      const stashEl = m.host.querySelector('[data-testid="stash-panel"]') as StubElement | null;
      const bountyEl = m.host.querySelector('[data-testid="hub-bounty-panel"]') as StubElement | null;
      const telemetryEl = m.host.querySelector('[data-testid="telemetry-wall-panel"]') as StubElement | null;

      expect(stashEl).not.toBeNull();
      expect(bountyEl).not.toBeNull();
      expect(telemetryEl).not.toBeNull();
      expect(stashEl?.hidden).toBe(true);
      expect(bountyEl?.hidden).toBe(true);
      expect(telemetryEl?.hidden).toBe(true);

      const backdropIdx = m.hudRoot.children.indexOf(m.backdrop);
      expect(backdropIdx).toBeGreaterThanOrEqual(0);
      expect(m.hudRoot.children.indexOf(stashEl as StubElement)).toBeGreaterThan(backdropIdx);
      expect(m.hudRoot.children.indexOf(bountyEl as StubElement)).toBeGreaterThan(backdropIdx);
      expect(m.hudRoot.children.indexOf(telemetryEl as StubElement)).toBeGreaterThan(backdropIdx);

      // Outside playing flow, toggle methods do not open panels
      m.hud.toggleStash(true);
      m.hud.toggleBounties(true);
      m.hud.toggleTelemetryWall(true);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(stashEl?.hidden).toBe(true);
    } finally {
      m.hud.dispose();
    }

    expect(m.host.querySelector('[data-testid="stash-panel"]')).toBeNull();
    expect(m.host.querySelector('[data-testid="hub-bounty-panel"]')).toBeNull();
    expect(m.host.querySelector('[data-testid="telemetry-wall-panel"]')).toBeNull();
    expect(m.head.querySelectorAll('[data-testid="stash-panel-style"]')).toHaveLength(0);
    expect(m.head.querySelectorAll('[data-testid="hub-bounty-panel-style"]')).toHaveLength(0);
    expect(m.head.querySelectorAll('[data-testid="telemetry-wall-style"]')).toHaveLength(0);
    expect((m.docListeners.get('click') ?? []).length).toBe(0);
  });

  test('routes mutual exclusion among Outpost panels and 7 overlayMachine overlays with capturesInput and backdrop sync', () => {
    const m = mountTestHud();
    try {
      m.store.setState({ flow: 'playing' });
      expect(m.hud.capturesInput()).toBe(false);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');

      const stashEl = m.host.querySelector('[data-testid="stash-panel"]') as StubElement;
      const bountyEl = m.host.querySelector('[data-testid="hub-bounty-panel"]') as StubElement;
      const telemetryEl = m.host.querySelector('[data-testid="telemetry-wall-panel"]') as StubElement;

      // 1. Open stash
      m.hud.toggleStash(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('stash');
      expect(stashEl.hidden).toBe(false);
      expect(bountyEl.hidden).toBe(true);
      expect(telemetryEl.hidden).toBe(true);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('stash');
      expect(m.backdrop.hidden).toBe(false);
      expect(m.hud.capturesInput()).toBe(true);

      // 2. Switching to bounties closes stash
      m.hud.toggleBounties(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('bounty');
      expect(stashEl.hidden).toBe(true);
      expect(bountyEl.hidden).toBe(false);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('bounty');
      expect(m.backdrop.hidden).toBe(false);
      expect(m.hud.capturesInput()).toBe(true);

      // 3. Switching to telemetry wall closes bounties
      m.hud.toggleTelemetryWall(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('telemetry');
      expect(bountyEl.hidden).toBe(true);
      expect(telemetryEl.hidden).toBe(false);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('telemetry');

      // 4. Opening inventory closes active Outpost panel
      m.hud.toggleInventory(true);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(telemetryEl.hidden).toBe(true);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('inventory');
      expect(m.host.querySelector('[data-testid="inventory-panel"]')?.hidden).toBe(false);

      // 5. Opening stash while inventory is open closes inventory cleanly
      m.hud.toggleStash(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('stash');
      expect(stashEl.hidden).toBe(false);
      expect(m.host.querySelector('[data-testid="inventory-panel"]')?.hidden).toBe(true);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('stash');

      // 6. Leaving playing closes active Outpost panel
      m.store.setState({ flow: 'paused' });
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(stashEl.hidden).toBe(true);
      expect(m.backdrop.hidden).toBe(false);
      expect(m.hudRoot.getAttribute('data-menu-stack')).toBe('pause');
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
    } finally {
      m.hud.dispose();
    }
  });

  test('updates mounted panels, delegates callbacks, and dismisses via Escape, backdrop click, or close button with focus restore', () => {
    const onQuickPrep = vi.fn();
    const onClaim = vi.fn();
    const onStashClose = vi.fn();
    const onTelemetryClose = vi.fn();

    const m = mountTestHud({
      stash: { onQuickPrep, onClose: onStashClose },
      bounty: { onClaim },
      telemetry: { onClose: onTelemetryClose },
    });

    try {
      m.store.setState({ flow: 'playing' });
      const trigger = m.doc.createElement('button');
      m.body.append(trigger);
      trigger.focus();

      // Stash update + callback + Escape dismissal
      m.hud.updateStash(makeStashViewModel());
      expect(m.host.querySelector('[data-testid="stash-scrip"]')?.textContent).toBe('SCRIP: 420');
      m.hud.toggleStash(true);
      m.host.querySelector('[data-testid="quick-prep-btn"]')?.click();
      expect(onQuickPrep).toHaveBeenCalledTimes(1);
      // Clicking inside panel must not dismiss
      expect(m.hud.getActiveOutpostPanel()).toBe('stash');

      m.sounds.length = 0;
      const esc = dispatchKey(m.win, 'Escape');
      expect(esc.defaultPrevented).toBe(true);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(onStashClose).toHaveBeenCalledTimes(1);
      expect(m.sounds.filter((s) => s === 'close')).toHaveLength(1);
      expect(m.doc.activeElement).toBe(trigger);
      expect(m.flows).toEqual([]);

      // Bounty update + claim + backdrop dismissal
      const baseBounties = createHubBountiesState(7, 1);
      const firstBounty = baseBounties.bounties[0];
      const bounties = {
        ...baseBounties,
        bounties: baseBounties.bounties.map((b, idx) =>
          idx === 0 ? { ...b, progress: b.target, status: 'completed' as const } : b,
        ),
      };
      m.hud.updateBounties(bounties);
      m.hud.toggleBounties(true);
      if (firstBounty) {
        m.host.querySelector(`[data-testid="hub-bounty-claim-${firstBounty.id}"]`)?.click();
        expect(onClaim).toHaveBeenCalledWith(firstBounty.id);
      }

      m.sounds.length = 0;
      m.backdrop.click();
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(m.backdrop.hidden).toBe(true);
      expect(m.sounds.filter((s) => s === 'close')).toHaveLength(1);

      // Telemetry wall update + close button + setOutpostPanelCallbacks
      const wall: HubTelemetryWall = {
        wingsCleared: 1,
        totalWings: 5,
        clearedZoneIds: ['corroded_noir'],
        zonesCleared: 1,
        raresNeutralized: 4,
        fastestExtractionTicks: 3600,
        bossDefeated: false,
      };
      const debriefs: DebriefBeaconsSnapshot = snapshotDebriefBeacons(createDebriefTracker({ pell: ['b1'] }));
      m.hud.updateTelemetryWall(wall, debriefs);
      expect(m.host.querySelector('[data-testid="telemetry-wall-rares"]')?.textContent).toBe('04');
      expect(m.host.querySelector('[data-testid="telemetry-wall-wings-summary"]')?.textContent).toBe(
        '1/3 CLEARED',
      );

      m.hud.toggleTelemetryWall(true);
      m.host.querySelector('[data-testid="telemetry-wall-close"]')?.click();
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(onTelemetryClose).toHaveBeenCalledTimes(1);

      // Replacing callbacks dynamically works
      const lateQuickPrep = vi.fn();
      m.hud.setOutpostPanelCallbacks({ stash: { onQuickPrep: lateQuickPrep } });
      m.hud.toggleStash(true);
      m.host.querySelector('[data-testid="quick-prep-btn"]')?.click();
      expect(lateQuickPrep).toHaveBeenCalledTimes(1);
    } finally {
      m.hud.dispose();
    }
  });
});
