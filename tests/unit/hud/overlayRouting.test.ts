import gsap from 'gsap';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { resetDebugButtonReveal, revealDebugButton } from '../../../src/game/contracts/debugAccess';
import { createHud, createHudStore, type Hud } from '../../../src/game/hud';
import { preloadLazyPanels } from '../../../src/game/hud/lazyPanelCache';

beforeAll(preloadLazyPanels);

import type { HudIntents, HudState } from '../../../src/game/hud/state';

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

  listenerCount(type: string): number {
    return (this.listeners.get(type) ?? []).length;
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
  activeElement: unknown;
  documentElement: StubElement;
  body: StubElement;
  createElement: (tag: string) => StubElement;
  createElementNS: (ns: string, tag: string) => StubElement;
  querySelector: (selector: string) => StubElement | null;
  dispatchClickThroughDocument: (target: StubElement, evt: Event) => void;
}

function installDom(search = '?test=1') {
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
    location: { search },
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
    documentElement: null as unknown as StubElement,
    body: null as unknown as StubElement,
    createElement: (tag: string) => new StubElement(tag, doc),
    createElementNS: (ns: string, tag: string) => new StubElement(tag, doc, ns),
    querySelector: (selector: string) => doc.body.querySelector(selector),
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
  const body = new StubElement('body', doc);
  doc.documentElement = new StubElement('html', doc);
  doc.documentElement.appendChild(body);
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
  if (search !== '?test=1') {
    const tlStub = {
      fromTo: () => tlStub,
      to: () => tlStub,
      set: () => tlStub,
      kill: () => tlStub,
    } as unknown as gsap.core.Timeline;
    vi.spyOn(gsap, 'fromTo').mockImplementation(() => ({}) as gsap.core.Tween);
    vi.spyOn(gsap, 'killTweensOf').mockImplementation(() => {});
    vi.spyOn(gsap, 'set').mockImplementation(() => ({}) as gsap.core.Tween);
    vi.spyOn(gsap, 'timeline').mockImplementation(() => tlStub);
  }
  return { win, doc, body, docListeners };
}

function dispatchKey(
  win: EventTarget,
  key: string,
  target?: unknown,
): KeyboardEvent & { defaultPrevented: boolean } {
  const evt = new Event('keydown', { cancelable: true }) as KeyboardEvent & { key: string };
  Object.defineProperty(evt, 'key', { value: key });
  if (target) Object.defineProperty(evt, 'target', { value: target, configurable: true });
  win.dispatchEvent(evt);
  return evt;
}

interface MountedHud {
  host: StubElement;
  hudRoot: StubElement;
  backdrop: StubElement;
  store: StoreApi<HudState>;
  hud: Hud;
  flows: string[];
  stations: (string | null)[];
  sounds: string[];
  chosen: number[];
  win: ReturnType<typeof installDom>['win'];
  doc: StubDocument;
  body: StubElement;
  docListeners: Map<string, { fn: (e: unknown) => void; capture: boolean }[]>;
}

function mountHud(search = '?test=1'): MountedHud {
  const { win, doc, body, docListeners } = installDom(search);
  const host = doc.createElement('div');
  body.append(host);
  const flows: string[] = [];
  const stations: (string | null)[] = [];
  const sounds: string[] = [];
  const chosen: number[] = [];
  const store = createHudStore();
  const intents: HudIntents = {
    command: () => {},
    flow: (a) => flows.push(a),
    openStation: (s) => {
      stations.push(s);
      store.setState({ openStation: s });
    },
    toggleInventory: (open) => hud.toggleInventory(open),
    settings: () => {},
    uiSound: (n) => sounds.push(n),
    chooseStory: (idx) => chosen.push(idx),
  };
  const hud = createHud(host as unknown as HTMLElement, store, intents);
  const hudRoot = host.querySelector('[data-testid="hud-root"]') as StubElement;
  const backdrop = host.querySelector('[data-testid="dlg-backdrop"]') as StubElement;
  return {
    host,
    hudRoot,
    backdrop,
    store,
    hud,
    flows,
    stations,
    sounds,
    chosen,
    win,
    doc,
    body,
    docListeners,
  };
}

const OVERLAY_TESTIDS: Record<
  'inventory' | 'station' | 'localMap' | 'worldMap' | 'settings' | 'conversation' | 'debug',
  string
> = {
  inventory: 'inventory-panel',
  station: 'station-panel',
  localMap: 'minimap-overlay',
  worldMap: 'world-map',
  settings: 'settings-panel',
  conversation: 'story-dialog',
  debug: 'debug-atlas',
};

function visibleOverlays(host: StubElement): string[] {
  return Object.entries(OVERLAY_TESTIDS)
    .filter(([, testid]) => {
      const el = host.querySelector(`[data-testid="${testid}"]`);
      return el !== null && !el.hidden;
    })
    .map(([kind]) => kind);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('HUD unified 7-overlay routing (src/game/hud/index.ts)', () => {
  test('routes all 7 overlays with mutual exclusion, data-overlay sync, shared backdrop, and capturesInput()', () => {
    const m = mountHud('');
    try {
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
      expect(m.backdrop.hidden).toBe(false);
      expect(m.backdrop.getAttribute('data-open')).toBe('true');
      expect(m.hud.capturesInput()).toBe(true); // flow === 'title'

      m.store.setState({ flow: 'playing' });
      expect(m.hud.capturesInput()).toBe(false);
      expect(visibleOverlays(m.host)).toEqual([]);

      // 1. inventory
      m.hud.toggleInventory(true);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('inventory');
      expect(visibleOverlays(m.host)).toEqual(['inventory']);
      expect(m.backdrop.hidden).toBe(false);
      expect(m.backdrop.getAttribute('data-open')).toBe('true');
      expect(m.hud.capturesInput()).toBe(true);

      // 2. inventory -> localMap via M
      dispatchKey(m.win, 'm');
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('localMap');
      expect(visibleOverlays(m.host)).toEqual(['localMap']);
      expect(m.backdrop.hidden).toBe(false);
      expect(m.hud.capturesInput()).toBe(true);

      // 3. localMap -> worldMap via [ATLAS N] button
      m.host.querySelector('[data-testid="minimap-open-atlas"]')?.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('worldMap');
      expect(visibleOverlays(m.host)).toEqual(['worldMap']);
      expect(m.backdrop.hidden).toBe(false);
      expect(m.hud.capturesInput()).toBe(true);

      // 4. worldMap -> station via store openStation
      m.store.setState({ openStation: 'merchant' });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('station');
      expect(visibleOverlays(m.host)).toEqual(['station']);
      expect(m.backdrop.hidden).toBe(false);
      expect(m.hud.capturesInput()).toBe(true);

      // 5. station -> inventory clears openStation intent and hides station
      m.hud.toggleInventory(true);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('inventory');
      expect(visibleOverlays(m.host)).toEqual(['inventory']);
      expect(m.stations).toEqual([null]);
      expect(m.store.getState().openStation).toBeNull();

      // 6. inventory -> debug via F9 once debug is revealed (?debug=1 or Tab × 3)
      revealDebugButton();
      dispatchKey(m.win, 'F9');
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('debug');
      expect(visibleOverlays(m.host)).toEqual(['debug']);
      expect(m.backdrop.hidden).toBe(false);
      expect(m.hud.capturesInput()).toBe(true);

      // 7. debug -> conversation via store conversation
      m.store.setState({
        conversation: {
          lines: [{ speaker: 'k04', line: 'Telemetry live.' }],
          choices: [{ index: 0, text: 'Acknowledge.' }],
        },
      });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('conversation');
      expect(visibleOverlays(m.host)).toEqual(['conversation']);
      expect(m.backdrop.hidden).toBe(false);
      expect(m.hud.capturesInput()).toBe(true);

      // 8. conversation -> worldMap via N
      dispatchKey(m.win, 'n');
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('worldMap');
      expect(visibleOverlays(m.host)).toEqual(['worldMap']);
      expect(m.backdrop.hidden).toBe(false);

      // 9. Pause -> settings
      m.store.setState({ flow: 'paused' });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
      expect(visibleOverlays(m.host)).toEqual([]);
      expect(m.backdrop.hidden).toBe(false);
      m.host.querySelector('[data-testid="pause-settings"]')?.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('settings');
      expect(visibleOverlays(m.host)).toEqual(['settings']);
      expect(m.backdrop.hidden).toBe(false);
      expect(m.hud.capturesInput()).toBe(true);
    } finally {
      m.hud.dispose();
    }
  });

  test('Escape dismisses every active overlay in one press with close audio and falls back to pause/resume', () => {
    resetDebugButtonReveal();
    const m = mountHud('?debug=1');
    try {
      m.store.setState({ flow: 'playing' });

      const cases: Array<{
        kind: keyof typeof OVERLAY_TESTIDS;
        open: () => void;
        reset?: () => void;
      }> = [
        { kind: 'inventory', open: () => m.hud.toggleInventory(true) },
        {
          kind: 'station',
          open: () => m.store.setState({ openStation: 'merchant' }),
        },
        { kind: 'localMap', open: () => dispatchKey(m.win, 'm') },
        { kind: 'worldMap', open: () => dispatchKey(m.win, 'n') },
        { kind: 'debug', open: () => dispatchKey(m.win, '0') },
        {
          kind: 'conversation',
          open: () =>
            m.store.setState({
              conversation: {
                lines: [{ speaker: 'k04', line: 'Channel open.' }],
                choices: [],
              },
            }),
          reset: () => m.store.setState({ conversation: null }),
        },
      ];

      const opener = m.doc.createElement('button');
      m.body.append(opener);
      for (const c of cases) {
        opener.focus();
        m.sounds.length = 0;
        m.flows.length = 0;
        c.open();
        expect(m.hudRoot.getAttribute('data-overlay')).toBe(c.kind);
        expect(visibleOverlays(m.host)).toEqual([c.kind]);

        const esc = dispatchKey(m.win, 'Escape');
        expect(esc.defaultPrevented).toBe(true);
        expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
        expect(visibleOverlays(m.host)).toEqual([]);
        expect(m.backdrop.hidden).toBe(true);
        expect(m.hud.capturesInput()).toBe(false);
        expect(m.sounds.filter((s) => s === 'close')).toHaveLength(1);
        expect(m.doc.activeElement === opener, c.kind).toBe(true);
        expect(m.flows).toEqual([]);
        c.reset?.();
      }

      // Settings over pause closes back to pause-screen without resuming
      m.store.setState({ flow: 'paused' });
      m.host.querySelector('[data-testid="pause-settings"]')?.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('settings');
      const paused = m.host.querySelector('[data-testid="pause-screen"]');
      expect(paused?.hidden).toBe(false);
      expect(paused?.getAttribute('inert')).toBe('');

      m.sounds.length = 0;
      m.flows.length = 0;
      dispatchKey(m.win, 'Escape');
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
      expect(m.host.querySelector('[data-testid="pause-screen"]')?.hidden).toBe(false);
      expect(m.sounds.filter((s) => s === 'close')).toHaveLength(1);
      expect(m.flows).toEqual([]);

      // Escape with no active overlay pauses when playing and resumes when paused
      m.store.setState({ flow: 'playing' });
      dispatchKey(m.win, 'Escape');
      m.store.setState({ flow: 'paused' });
      dispatchKey(m.win, 'Escape');
      expect(m.flows).toEqual(['pause', 'resume']);
    } finally {
      m.hud.dispose();
    }
  });

  test('shared backdrop click and outside click dismiss active overlays and restore focus', () => {
    const m = mountHud('');
    try {
      m.store.setState({ flow: 'playing' });
      const trigger = m.doc.createElement('button');
      m.body.append(trigger);

      // localMap restores focus to connected trigger on backdrop click
      trigger.focus();
      dispatchKey(m.win, 'm');
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('localMap');
      expect(m.doc.activeElement).not.toBe(trigger);

      // Clicking inside the localMap overlay does not dismiss it
      m.host.querySelector('[data-testid="minimap-overlay"]')?.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('localMap');

      m.sounds.length = 0;
      m.backdrop.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
      expect(m.backdrop.hidden).toBe(true);
      expect(m.doc.activeElement).toBe(trigger);
      expect(m.sounds.filter((s) => s === 'close')).toHaveLength(1);

      // inventory restores focus on outside document click
      trigger.focus();
      m.hud.toggleInventory(true);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('inventory');
      m.sounds.length = 0;
      m.body.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
      expect(m.doc.activeElement).toBe(trigger);
      expect(m.sounds.filter((s) => s === 'close')).toHaveLength(1);

      // conversation dismisses on backdrop click without double-emitting close sound
      m.store.setState({
        conversation: {
          lines: [{ speaker: 'supervisor', line: 'Check log.' }],
          choices: [],
        },
      });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('conversation');
      m.sounds.length = 0;
      m.backdrop.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
      expect(m.chosen).toEqual([0]);
      expect(m.sounds.filter((s) => s === 'close')).toHaveLength(1);
    } finally {
      m.hud.dispose();
    }
  });

  test('Production build offers DBG and its keys by default except in test mode', () => {
    vi.stubEnv('DEV', false);
    try {
      for (const [search, initiallyVisible, allowed] of [
        ['', false, true],
        ['?test=1', false, false],
        ['?debug=1', true, true],
      ] as const) {
        resetDebugButtonReveal();
        const m = mountHud(search);
        try {
          m.store.setState({ flow: 'playing' });
          const trigger = m.host.querySelector('[data-testid="debug-trigger"]') as StubElement;
          expect(trigger.hidden).toBe(!initiallyVisible);
          if (allowed && !initiallyVisible) {
            // 1st & 2nd 0 do not reveal or open debug; 3rd rapid 0 reveals the trigger button.
            dispatchKey(m.win, '0');
            dispatchKey(m.win, '0');
            expect(trigger.hidden).toBe(true);
            expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
            dispatchKey(m.win, '0');
            expect(trigger.hidden).toBe(false);
            expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
          }
          for (const [key, shown] of [
            ['0', 'debug'],
            ['0', 'none'],
            ['F9', 'debug'],
          ] as const) {
            dispatchKey(m.win, key);
            expect(m.hudRoot.getAttribute('data-overlay')).toBe(allowed ? shown : 'none');
          }
          if (allowed) {
            // Escape closes the view first and does not pause the game.
            dispatchKey(m.win, 'Escape');
            expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
            expect(m.flows).toEqual([]);
          }
        } finally {
          m.hud.dispose();
        }
      }
    } finally {
      resetDebugButtonReveal();
      vi.unstubAllEnvs();
    }
  });

  test('external triggers (debug-trigger, hud-minimap, hotbar GEAR) toggle cleanly without backdrop conflict', () => {
    const m = mountHud();
    try {
      m.store.setState({ flow: 'playing' });

      // ?test=1 blocks Tab/F9 from toggling debug
      const tabEvt = dispatchKey(m.win, 'Tab');
      const f9Evt = dispatchKey(m.win, 'F9');
      expect(tabEvt.defaultPrevented).toBe(false);
      expect(f9Evt.defaultPrevented).toBe(false);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');

      // debug-trigger toggles debug open and closed cleanly
      const dbgTrigger = m.host.querySelector('[data-testid="debug-trigger"]') as StubElement;
      dbgTrigger.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('debug');
      dbgTrigger.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');

      // hud-minimap canvas toggles localMap open and closed cleanly
      const radar = m.host.querySelector('[data-testid="hud-minimap"]') as StubElement;
      radar.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('localMap');
      radar.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');

      // hotbar GEAR toggles inventory open and closed cleanly
      const gearBtn = m.host
        .querySelectorAll('button')
        .find((b) => b.textContent?.includes('GEAR')) as StubElement;
      gearBtn.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('inventory');
      gearBtn.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');

      // M/N are ignored while typing inside a form field
      const input = m.doc.createElement('input');
      input.type = 'text';
      m.body.append(input);
      input.focus();
      expect(m.hud.capturesInput()).toBe(true);
      const mEvt = dispatchKey(m.win, 'm', input);
      const nEvt = dispatchKey(m.win, 'n', input);
      expect(mEvt.defaultPrevented).toBe(false);
      expect(nEvt.defaultPrevented).toBe(false);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
    } finally {
      m.hud.dispose();
    }
  });

  test('does not open stationPanel outside playing flow and does not mutate/spread store snapshots', () => {
    const m = mountHud();
    try {
      m.store.setState({ flow: 'title', openStation: 'merchant' });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
      expect(m.host.querySelector('[data-testid="station-panel"]')?.hidden).toBe(true);

      // Entering playing while openStation is set opens station cleanly
      m.store.setState({ flow: 'playing' });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('station');
      expect(m.host.querySelector('[data-testid="station-panel"]')?.hidden).toBe(false);

      // Leaving playing closes gameplay-bound station overlay
      m.store.setState({ flow: 'paused' });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
      expect(m.host.querySelector('[data-testid="station-panel"]')?.hidden).toBe(true);

      // Debug stays open across flow changes
      m.host.querySelector('[data-testid="debug-trigger"]')?.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('debug');
      m.store.setState({ flow: 'playing' });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('debug');
      m.store.setState({ flow: 'dead' });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('debug');
    } finally {
      m.hud.dispose();
    }
  });

  test('dispose() detaches document/backdrop listeners cleanly', () => {
    const m = mountHud();
    const docClicksBefore = (m.docListeners.get('click') ?? []).length;
    expect(docClicksBefore).toBeGreaterThanOrEqual(1);
    m.hud.dispose();
    expect((m.docListeners.get('click') ?? []).length).toBe(0);
    expect(m.backdrop.listenerCount('click')).toBe(0);
  });

  test('mandatory mustAnswer conversation blocks all overlay hotkeys, backdrop clicks, and panel toggles to preserve mutual exclusion', () => {
    resetDebugButtonReveal();
    const m = mountHud('?debug=1');
    try {
      revealDebugButton();
      m.store.setState({
        flow: 'playing',
        conversation: {
          lines: [{ speaker: 'interlocutor', line: 'Answer the question.' }],
          choices: [
            { index: 0, text: 'Refuse.' },
            { index: 1, text: 'Comply.' },
          ],
          mustAnswer: true,
        },
      });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('conversation');
      expect(visibleOverlays(m.host)).toEqual(['conversation']);

      // Hotkeys: I, C, K, M, N, H (guide default), G, Tab (when bound to a panel), 0, F9, Escape
      for (const [key, code] of [
        ['i', 'KeyI'],
        ['c', 'KeyC'],
        ['k', 'KeyK'],
        ['m', 'KeyM'],
        ['n', 'KeyN'],
        ['h', 'KeyH'],
        ['g', 'KeyG'],
        ['0', 'Digit0'],
        ['F9', 'F9'],
        ['Escape', 'Escape'],
      ] as const) {
        const evt = new Event('keydown', { cancelable: true }) as KeyboardEvent & {
          key: string;
          code: string;
        };
        Object.defineProperty(evt, 'key', { value: key });
        Object.defineProperty(evt, 'code', { value: code });
        m.win.dispatchEvent(evt);
        expect(m.hudRoot.getAttribute('data-overlay'), `after key ${key}`).toBe('conversation');
        expect(visibleOverlays(m.host), `visible overlays after key ${key}`).toEqual(['conversation']);
        expect(m.flows, `flows after key ${key}`).toEqual([]);
      }

      // Even if Tab is custom-bound to inventory or map, Tab cannot open another overlay during mustAnswer
      const prevSettings = m.store.getState().settings;
      m.store.setState({
        settings: {
          ...prevSettings,
          bindings: { ...prevSettings.bindings, map: ['Tab'] },
        },
      });
      const tabEvt = new Event('keydown', { cancelable: true }) as KeyboardEvent & {
        key: string;
        code: string;
      };
      Object.defineProperty(tabEvt, 'key', { value: 'Tab' });
      Object.defineProperty(tabEvt, 'code', { value: 'Tab' });
      m.win.dispatchEvent(tabEvt);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('conversation');
      expect(visibleOverlays(m.host)).toEqual(['conversation']);

      // Backdrop click & outside click do not dismiss or desync overlay state
      m.backdrop.click();
      m.body.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('conversation');
      expect(visibleOverlays(m.host)).toEqual(['conversation']);

      // Programmatic toggles (togglePlayPanel, setOutpostPanel, openDebug) are blocked
      m.hud.toggleInventory(true);
      m.hud.toggleSkillLoadout(true);
      m.hud.toggleTacticalMap(true);
      m.hud.toggleWorldAtlas(true);
      m.hud.toggleStash(true);
      m.hud.toggleBounties(true);
      m.hud.toggleTelemetryWall(true);
      m.hud.toggleCalibrationBench(true);
      m.hud.openDebug();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('conversation');
      expect(visibleOverlays(m.host)).toEqual(['conversation']);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();

      // Hotbar buttons and minimap/debug triggers are also blocked
      m.host.querySelector('[data-testid="hotbar-skills-btn"]')?.click();
      m.host.querySelector('[data-testid="hotbar-guide-btn"]')?.click();
      m.host.querySelector('[data-testid="hud-minimap"]')?.click();
      m.host.querySelector('[data-testid="debug-trigger"]')?.click();
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('conversation');
      expect(visibleOverlays(m.host)).toEqual(['conversation']);

      // Once answered (conversation cleared), overlays open normally again
      m.store.setState({ conversation: null });
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('none');
      m.hud.toggleInventory(true);
      expect(m.hudRoot.getAttribute('data-overlay')).toBe('inventory');
    } finally {
      m.hud.dispose();
      resetDebugButtonReveal();
    }
  });
});
