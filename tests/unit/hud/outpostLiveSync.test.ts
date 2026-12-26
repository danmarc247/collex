import * as THREE from 'three/webgpu';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { preloadLazyPanels } from '../../../src/game/hud/lazyPanelCache';

beforeAll(preloadLazyPanels);

import { createCameraRig } from '../../../src/game/camera';
import { createHubShortcutRegistry } from '../../../src/game/contracts/hubShortcuts';
import { createDebriefFeed, createOperatorDebriefs } from '../../../src/game/contracts/operatorDebriefs';
import { createHubInteractionRouter } from '../../../src/game/game/hubInteractionRouter';
import type { Narrator } from '../../../src/game/game/modules';
import { createHud, createHudStore, type Hud, type OutpostPanelKind } from '../../../src/game/hud';
import type { HudIntents, HudState } from '../../../src/game/hud/state';
import { createHudSync } from '../../../src/game/hudSync';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { createEmptyLoadouts, saveLoadoutPreset } from '../../../src/sim/economy/loadouts';
import { createEmptyStash, depositToStash } from '../../../src/sim/economy/stash';
import { generateItem } from '../../../src/sim/items';
import type { StationKind } from '../../../src/sim/level/schema';
import {
  aggregateTelemetryWall,
  createDebriefTracker,
  snapshotDebriefBeacons,
} from '../../../src/sim/npc/hubProgression';
import { deployToSector } from '../../../src/sim/step';
import { applyAilmentBuildup } from '../../../src/sim/systems/ailments';
import { createHubBountiesState, recordBountyProgress } from '../../../src/sim/systems/hubBounties';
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
      if (typeof n === 'string') this._text += n;
      else this.appendChild(n);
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
    if (this.parentElement) this.parentElement.removeChild(this);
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
    if (!evt.target) Object.defineProperty(evt, 'target', { value: this, configurable: true });
    const chain: StubElement[] = [];
    let cur: StubElement | null = this;
    while (cur) {
      chain.push(cur);
      cur = cur.parentElement;
    }
    let stopped = false;
    const origStop = evt.stopPropagation.bind(evt);
    evt.stopPropagation = () => {
      stopped = true;
      origStop();
    };
    for (let i = chain.length - 1; i >= 1 && !stopped; i--) {
      for (const entry of [...(chain[i]?.listeners.get(evt.type) ?? [])]) {
        if (entry.capture) entry.fn(evt);
      }
    }
    if (!stopped) {
      for (const entry of [...(this.listeners.get(evt.type) ?? [])]) entry.fn(evt);
    }
    if (evt.bubbles) {
      for (let i = 1; i < chain.length && !stopped; i++) {
        for (const entry of [...(chain[i]?.listeners.get(evt.type) ?? [])]) {
          if (!entry.capture) entry.fn(evt);
        }
      }
    }
    return !evt.defaultPrevented;
  }

  click(): void {
    if (this.disabled) return;
    this.dispatchEvent(new Event('click', { bubbles: true, cancelable: true }));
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
      { get: (target, prop: string) => (prop in target ? target[prop] : noop) },
    );
  }
}

function matchesSelector(el: StubElement, selector: string): boolean {
  const s = selector.trim();
  if (s === '[hidden]') return el.hidden;
  if (s.startsWith('.')) {
    return s
      .slice(1)
      .split('.')
      .every((c) => el.classList.contains(c));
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
  return el.tagName.toUpperCase() === s.toUpperCase();
}

interface StubDocument extends EventTarget {
  activeElement: unknown;
  head: StubElement;
  body: StubElement;
  createElement: (tag: string) => StubElement;
  createElementNS: (ns: string, tag: string) => StubElement;
  querySelector: (selector: string) => StubElement | null;
  querySelectorAll: (selector: string) => StubElement[];
}

function installDom() {
  const computedStyleStub = (el: StubElement) =>
    new Proxy(
      {
        getPropertyValue: (k: string) => (el.style.getPropertyValue as (name: string) => string)(k) ?? '',
        transform: 'none',
        opacity: '1',
      } as Record<string, unknown>,
      { get: (target, prop: string) => (prop in target ? target[prop] : '') },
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

  const docTarget = new EventTarget();
  let activeEl: unknown = null;
  const doc: StubDocument = Object.assign(docTarget, {
    activeElement: null as unknown,
    head: null as unknown as StubElement,
    body: null as unknown as StubElement,
    createElement: (tag: string) => new StubElement(tag, doc),
    createElementNS: (ns: string, tag: string) => new StubElement(tag, doc, ns),
    querySelector: (selector: string) => doc.body.querySelector(selector) ?? doc.head.querySelector(selector),
    querySelectorAll: (selector: string) => [
      ...doc.head.querySelectorAll(selector),
      ...doc.body.querySelectorAll(selector),
    ],
  });
  doc.head = new StubElement('head', doc);
  doc.body = new StubElement('body', doc);
  activeEl = doc.body;
  Object.defineProperty(doc, 'activeElement', {
    get: () => activeEl,
    set: (el: unknown) => {
      activeEl = el;
    },
    configurable: true,
  });

  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('getComputedStyle', computedStyleStub);
  vi.stubGlobal('HTMLElement', StubElement);
  vi.stubGlobal('Element', StubElement);
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  return { win, doc, head: doc.head, body: doc.body };
}

function mountTestHud() {
  const { doc, body } = installDom();
  const host = doc.createElement('div');
  body.append(host);
  const store: StoreApi<HudState> = createHudStore();
  const intents: HudIntents = {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: (s) => store.setState({ openStation: s }),
    toggleInventory: (open) => hud.toggleInventory(open),
    settings: vi.fn(),
    uiSound: vi.fn(),
  };
  const hud: Hud = createHud(host as unknown as HTMLElement, store, intents);
  return { host, store, hud };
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

describe('HubInteractionRouter Outpost-04 live panel & inkKnot routing', () => {
  test('stash shortcut routes to hud.toggleStash(true) instead of falling back to merchant', () => {
    const m = mountTestHud();
    const sim = createTrackedSim({ seed: 7, scene: 'hub' });
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing inventory');
    inv.currencies.scrip = 330;
    const openedStations: StationKind[] = [];

    try {
      m.store.setState({ flow: 'playing' });
      const toggleStashSpy = vi.spyOn(m.hud, 'toggleStash');
      const router = createHubInteractionRouter({
        sim,
        hud: m.hud,
        openStationPanel: (st) => openedStations.push(st),
      });

      const shortcuts = createHubShortcutRegistry({
        isHubActive: () => sim.level.theme === 'hub',
        isInputCaptured: () => m.hud.capturesInput() || m.store.getState().flow !== 'playing',
        onTrigger: (target) => router.handleShortcutTarget(target),
      });
      shortcuts.register({ id: 'hub-stash', label: 'Stash', code: 'KeyS', target: 'stash' });

      expect(shortcuts.handleKeyDown({ code: 'KeyS' })).toBe(true);
      expect(toggleStashSpy).toHaveBeenCalledWith(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('stash');
      expect(openedStations).toEqual([]);
      expect(m.host.querySelector('[data-testid="stash-panel"]')?.hidden).toBe(false);
      expect(m.host.querySelector('[data-testid="stash-scrip"]')?.textContent).toBe('SCRIP: 330');

      shortcuts.dispose();
    } finally {
      m.hud.dispose();
    }
  });

  test('Pell keeps the post-run pin until dialogue finishes', () => {
    const m = mountTestHud();
    try {
      const sim = createTrackedSim({ seed: 11, scene: 'hub', skipPrologue: true });
      const run = sim.world.get(Run);
      if (!run) throw new Error('missing run');
      sim.world.set(Run, { ...run, sectorsCleared: 1 });
      let active = false;
      const router = createHubInteractionRouter({
        sim,
        hud: m.hud,
        openStationPanel: () => {},
        greetOperator: () => {
          active = true;
        },
        hasActiveConversation: () => active,
      });
      const sync = createHudSync(new THREE.Vector3()),
        rig = createCameraRig(1);
      const read = createDebriefFeed();
      const beacon = () => read(sim, 1, 0, 0, 1, false, 0).operators.pell.overheadMarker;
      expect(beacon()).toBe('!');
      const pin = () =>
        sync
          .build(sim, [], rig, sim.level.start, { w: 1280, h: 720 }, 1 / 60)
          .dots?.find((d) => d.station === 'merchant')?.unread === true;
      expect(pin()).toBe(true);
      router.openHubStation('merchant', false);
      router.syncConversationHandoff({ lines: [{ speaker: 'merchant', line: 'Report' }], choices: [] });
      expect(pin()).toBe(true);
      active = false;
      router.syncConversationHandoff(null);
      expect(pin()).toBe(false);
      expect(beacon()).toBeNull();
      expect(sim.seenBeatIds?.has('post_run_requisition_1')).toBe(true);
    } finally {
      m.hud.dispose();
    }
  });
  test.each([
    ['merchant', 'pell'],
    ['gaffer', 'solis'],
    ['supervisor', 'kroll'],
  ] as const)('the pin and the mark of %s go out together, once everything is told', (station, operator) => {
    const m = mountTestHud();
    try {
      const sim = createTrackedSim({ seed: 11, scene: 'hub', skipPrologue: true });
      const run = sim.world.get(Run);
      if (!run) throw new Error('missing run');
      sim.world.set(Run, { ...run, sectorsCleared: 3, deaths: 1 });
      let active = false;
      const router = createHubInteractionRouter({
        sim,
        hud: m.hud,
        openStationPanel: () => {},
        greetOperator: () => {
          active = true;
        },
        hasActiveConversation: () => active,
      });
      const sync = createHudSync(new THREE.Vector3()),
        rig = createCameraRig(1);
      const read = createOperatorDebriefs();
      const mark = () => read(sim).operators[operator].overheadMarker === '!';
      const pins = () =>
        sync
          .build(sim, [], rig, sim.level.start, { w: 1280, h: 720 }, 1 / 60)
          .dots?.filter((d) => d.unread)
          .map((d) => d.station);
      expect(mark()).toBe(true);
      expect(pins()?.sort()).toEqual(['gaffer', 'merchant', 'supervisor']);
      router.openHubStation(station, false);
      router.syncConversationHandoff({ lines: [{ speaker: station, line: 'Report' }], choices: [] });
      expect(pins()).toContain(station);
      active = false;
      router.syncConversationHandoff(null);
      expect(mark()).toBe(false);
      expect(pins()).toHaveLength(2);
      expect(pins()).not.toContain(station);
    } finally {
      m.hud.dispose();
    }
  });
  test('bounties ([B] / supervisor) routes to hud.toggleBounties(true) and telemetry ([T]) routes to hud.toggleTelemetryWall(true)', () => {
    const m = mountTestHud();
    const sim = createTrackedSim({ seed: 11, scene: 'hub' });
    const openedStations: StationKind[] = [];
    const seenBeatIds = new Set<string>();
    let activeConvo = false;
    const greetCalls: { station: StationKind; inkKnot?: string }[] = [];

    try {
      m.store.setState({ flow: 'playing' });
      const toggleBountiesSpy = vi.spyOn(m.hud, 'toggleBounties');
      const toggleTelemetrySpy = vi.spyOn(m.hud, 'toggleTelemetryWall');

      const router = createHubInteractionRouter({
        sim,
        hud: m.hud,
        openStationPanel: (st) => openedStations.push(st),
        seenBeatIds,
        greetOperator: (station, inkKnot) => {
          greetCalls.push({ station, inkKnot });
          activeConvo = true;
        },
        hasActiveConversation: () => activeConvo,
      });

      const shortcuts = createHubShortcutRegistry({
        isHubActive: () => sim.level.theme === 'hub',
        isInputCaptured: () => m.hud.capturesInput() || m.store.getState().flow !== 'playing',
        onTrigger: (target) => router.handleShortcutTarget(target),
      });
      shortcuts.register({ id: 'hub-bounties', label: 'Bounties', code: 'KeyB', target: 'supervisor' });

      // First [B] press triggers Kroll unread briefing with inkKnot, then hands off to hud.toggleBounties(true)
      expect(shortcuts.handleKeyDown({ code: 'KeyB' })).toBe(true);
      expect(greetCalls).toEqual([{ station: 'supervisor', inkKnot: 'ch01_kroll_briefing' }]);
      expect(seenBeatIds.has('supervisor_sector01_briefing')).toBe(true);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
      expect(openedStations).toEqual([]);

      router.syncConversationHandoff({ lines: [{ speaker: 'kroll', line: 'Check sector 1.' }], choices: [] });
      activeConvo = false;
      router.syncConversationHandoff(null);

      expect(toggleBountiesSpy).toHaveBeenCalledWith(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('bounty');
      expect(m.host.querySelector('[data-testid="hub-bounty-panel"]')?.hidden).toBe(false);
      expect(openedStations).toEqual([]);

      // Direct 'bounties' target also opens hud.toggleBounties(true)
      m.hud.toggleBounties(false);
      router.handleShortcutTarget('bounties');
      expect(m.hud.getActiveOutpostPanel()).toBe('bounty');

      // Direct 'telemetry' ([T]) target opens hud.toggleTelemetryWall(true)
      router.handleShortcutTarget('telemetry');
      expect(toggleTelemetrySpy).toHaveBeenCalledWith(true);
      expect(m.hud.getActiveOutpostPanel()).toBe('telemetry');
      expect(m.host.querySelector('[data-testid="telemetry-wall-panel"]')?.hidden).toBe(false);

      shortcuts.dispose();
    } finally {
      m.hud.dispose();
    }
  });

  test('passes resolution.beat.inkKnot to narrator.greet(sim, station, resolution.beat.inkKnot) and respects hub guard', () => {
    const m = mountTestHud();
    const sim = createTrackedSim({ seed: 7, scene: 'hub' });
    const greetMock = vi.fn().mockReturnValue([{ speaker: 'merchant', line: 'Manifest logged.' }]);
    const narrator: Narrator = {
      update: () => [],
      greet: greetMock as unknown as Narrator['greet'],
      conversation: () => null,
      decay: () => 0,
      save: () => null,
    };
    const barks: { speaker: string; line: string }[] = [];

    try {
      m.store.setState({ flow: 'playing' });
      const router = createHubInteractionRouter({
        sim,
        hud: m.hud,
        openStationPanel: vi.fn(),
        narrator,
        onBark: (speaker, line) => barks.push({ speaker, line }),
      });

      router.openHubStation('merchant', false);
      expect(greetMock).toHaveBeenCalledWith(sim, 'merchant', 'hub_pell_arrival');
      expect(barks).toEqual([{ speaker: 'merchant', line: 'Manifest logged.' }]);

      // Outside hub, outpost shortcuts are ignored
      deployToSector(sim, 'tenement');
      expect(router.openStash()).toBe(false);
      expect(router.openBounties()).toBe(false);
      expect(router.openTelemetryWall()).toBe(false);
      expect(m.hud.getActiveOutpostPanel()).toBeNull();
    } finally {
      m.hud.dispose();
    }
  });
});

describe('hudSync live Outpost-04 panel feeds (updateStash, updateBounties, updateTelemetryWall)', () => {
  test('feeds live updates only when in hub and panel is open or dirty-checked (zero per-frame DOM churn)', () => {
    const m = mountTestHud();
    const sim = createTrackedSim({ seed: 7, scene: 'hub' });
    const rig = createCameraRig(1);
    const focus = { x: sim.level.start.x, z: sim.level.start.z };
    const vp = { w: 1280, h: 720 };

    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing inventory');
    inv.currencies.scrip = 250;
    inv.stims = 1;

    const stash = createEmptyStash();
    const item = generateItem(createRng(5), inv, { level: 2, tier: 2, kind: 'weapon' });
    inv.items.push(item);
    expect(depositToStash(inv, stash, item.id, { tab: 0, slot: 0 }).ok).toBe(true);

    const presets = createEmptyLoadouts();
    saveLoadoutPreset(presets, 0, inv, { name: 'Breacher Rig', skills: ['arc_discharge', null, null, null] });

    let bounties = createHubBountiesState(7, 1, { level: 2 });
    const telemetryWall = aggregateTelemetryWall({
      clearedZoneIds: ['corroded_noir'],
      raresNeutralized: 3,
      bossDefeated: false,
      fastestExtractionTicks: 2400,
    });
    const debriefs = snapshotDebriefBeacons(createDebriefTracker({ pell: ['post_run_requisition_1'] }));

    const simExt = sim as unknown as {
      stash: typeof stash;
      loadouts: typeof presets;
      hubBounties: typeof bounties;
      telemetryWall: typeof telemetryWall;
      debriefs: typeof debriefs;
    };
    simExt.stash = stash;
    simExt.loadouts = presets;
    simExt.hubBounties = bounties;
    simExt.telemetryWall = telemetryWall;
    simExt.debriefs = debriefs;

    const updateStashSpy = vi.spyOn(m.hud, 'updateStash');
    const updateBountiesSpy = vi.spyOn(m.hud, 'updateBounties');
    const updateTelemetrySpy = vi.spyOn(m.hud, 'updateTelemetryWall');

    try {
      m.store.setState({ flow: 'playing' });
      const sync = createHudSync(new THREE.Vector3(), m.hud);

      // 1. All panels closed -> zero calls
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateStashSpy).not.toHaveBeenCalled();
      expect(updateBountiesSpy).not.toHaveBeenCalled();
      expect(updateTelemetrySpy).not.toHaveBeenCalled();

      // 2. Open Stash -> updates once, idle frames incur 0 extra calls
      m.hud.toggleStash(true);
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateStashSpy).toHaveBeenCalledTimes(1);
      expect(m.host.querySelector('[data-testid="stash-scrip"]')?.textContent).toBe('SCRIP: 250');
      expect(m.host.querySelector('[data-testid="stash-slot-name-0"]')?.textContent).toBe(item.name);
      expect(m.host.querySelector('[data-testid="loadout-name-0"]')?.textContent).toBe('Breacher Rig');

      sync.build(sim, [], rig, focus, vp, 1 / 60);
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateStashSpy).toHaveBeenCalledTimes(1);

      // Mutate scrip & ailment while open -> updates immediately once
      inv.currencies.scrip = 510;
      applyAilmentBuildup(sim, 'burn', 120, 'test');
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateStashSpy).toHaveBeenCalledTimes(2);
      expect(m.host.querySelector('[data-testid="stash-scrip"]')?.textContent).toBe('SCRIP: 510');
      expect(m.host.querySelector('[data-testid="quick-prep-detail"]')?.textContent).toContain('AILMENTS 1');

      // Mutate while closed -> 0 calls until reopened
      m.hud.toggleStash(false);
      inv.currencies.scrip = 640;
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateStashSpy).toHaveBeenCalledTimes(2);

      m.hud.toggleStash(true);
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateStashSpy).toHaveBeenCalledTimes(3);
      expect(m.host.querySelector('[data-testid="stash-scrip"]')?.textContent).toBe('SCRIP: 640');

      // 3. Open Bounties -> updates once, idle frames incur 0 extra calls, progress change updates once
      m.hud.toggleBounties(true);
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateBountiesSpy).toHaveBeenCalledTimes(1);
      expect(m.host.querySelector('[data-testid="hub-bounty-shift-meta"]')?.textContent).toContain(
        'SHIFT #1',
      );

      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateBountiesSpy).toHaveBeenCalledTimes(1);

      const firstBounty = bounties.bounties[0];
      if (firstBounty) {
        bounties = recordBountyProgress(bounties, firstBounty.kind, firstBounty.target).state;
        simExt.hubBounties = bounties;
      }
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateBountiesSpy).toHaveBeenCalledTimes(2);
      expect(m.host.querySelector('[data-testid="hub-bounty-count"]')?.textContent).toBe('1 / 3 READY');

      // 4. Open Telemetry Wall -> updates once, idle frames incur 0 extra calls, telemetry update refreshes
      m.hud.toggleTelemetryWall(true);
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateTelemetrySpy).toHaveBeenCalledTimes(1);
      expect(m.host.querySelector('[data-testid="telemetry-wall-rares"]')?.textContent).toBe('03');
      expect(m.host.querySelector('[data-testid="telemetry-wall-wings-summary"]')?.textContent).toBe(
        '1/3 CLEARED',
      );
      expect(m.host.querySelector('[data-testid="telemetry-wall-debrief-status-pell"]')?.textContent).toBe(
        '1 UNREAD',
      );

      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateTelemetrySpy).toHaveBeenCalledTimes(1);

      simExt.telemetryWall = aggregateTelemetryWall({
        clearedZoneIds: ['corroded_noir', 'subdeck_media'],
        raresNeutralized: 7,
        bossDefeated: false,
        fastestExtractionTicks: 1800,
      });
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateTelemetrySpy).toHaveBeenCalledTimes(2);
      expect(m.host.querySelector('[data-testid="telemetry-wall-rares"]')?.textContent).toBe('07');
      expect(m.host.querySelector('[data-testid="telemetry-wall-wings-summary"]')?.textContent).toBe(
        '2/3 CLEARED',
      );

      // 5. Outside hub -> zero outpost updates even when panel state was open
      const run = sim.world.get(Run);
      if (run) sim.world.set(Run, { ...run, scene: 'tenement' });
      simExt.telemetryWall = aggregateTelemetryWall({ zonesCleared: 3, raresNeutralized: 9 });
      sync.build(sim, [], rig, focus, vp, 1 / 60);
      expect(updateTelemetrySpy).toHaveBeenCalledTimes(2);
    } finally {
      m.hud.dispose();
    }
  });

  test('dirty-checks when getActiveOutpostPanel is omitted (minimal OutpostHudTarget)', () => {
    const sim = createTrackedSim({ seed: 7, scene: 'hub' });
    const rig = createCameraRig(1);
    const focus = { x: sim.level.start.x, z: sim.level.start.z };
    const vp = { w: 1280, h: 720 };

    const updateStash = vi.fn();
    const updateBounties = vi.fn();
    const updateTelemetryWall = vi.fn();
    const sync = createHudSync(new THREE.Vector3(), {
      updateStash,
      updateBounties,
      updateTelemetryWall,
    });

    sync.build(sim, [], rig, focus, vp, 1 / 60);
    expect(updateStash).toHaveBeenCalledTimes(1);
    expect(updateBounties).toHaveBeenCalledTimes(1);
    expect(updateTelemetryWall).toHaveBeenCalledTimes(1);

    // Unchanged subsequent frames do not re-emit
    sync.build(sim, [], rig, focus, vp, 1 / 60);
    sync.build(sim, [], rig, focus, vp, 1 / 60);
    expect(updateStash).toHaveBeenCalledTimes(1);
    expect(updateBounties).toHaveBeenCalledTimes(1);
    expect(updateTelemetryWall).toHaveBeenCalledTimes(1);

    // Changing only scrip updates only Stash
    const inv = sim.world.get(Inventory);
    if (inv) inv.currencies.scrip += 50;
    sync.build(sim, [], rig, focus, vp, 1 / 60);
    expect(updateStash).toHaveBeenCalledTimes(2);
    expect(updateBounties).toHaveBeenCalledTimes(1);
    expect(updateTelemetryWall).toHaveBeenCalledTimes(1);

    if (!inv) throw new Error('missing inventory');
    const recovered = generateItem(createRng(7), inv, { level: 1, tier: 4, kind: 'boots' });
    inv.recovery = [recovered];
    sync.build(sim, [], rig, focus, vp, 1 / 60);
    expect(updateStash).toHaveBeenLastCalledWith(expect.objectContaining({ recovery: [recovered] }));
    delete inv.recovery;
    sync.build(sim, [], rig, focus, vp, 1 / 60);
    expect(updateStash).toHaveBeenLastCalledWith(expect.objectContaining({ recovery: [] }));

    // Custom OutpostHudTarget without getActiveOutpostPanel works with setOutpostHud + reset
    const altStash = vi.fn();
    sync.setOutpostHud?.({
      getActiveOutpostPanel: (): OutpostPanelKind | null => 'stash',
      updateStash: altStash,
      updateBounties,
      updateTelemetryWall,
    });
    sync.build(sim, [], rig, focus, vp, 1 / 60);
    expect(altStash).toHaveBeenCalledTimes(1);
    expect(updateBounties).toHaveBeenCalledTimes(1);
    expect(updateTelemetryWall).toHaveBeenCalledTimes(1);
  });
});
