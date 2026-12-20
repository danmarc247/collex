import gsap from 'gsap';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { initialHudState } from '../../../src/game/hud/index';
import type { HudIntents, HudState } from '../../../src/game/hud/state';
import { createStationPanel } from '../../../src/game/hud/stations/index';
import { createUi } from '../../../src/game/hud/ui';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import type { StationKind } from '../../../src/sim/level/schema';
import {
  type ExtendedSaveData,
  parseSave,
  parseSaveWithDefaults,
  registerSector1SaveBridge,
  toSave,
} from '../../../src/sim/save';
import { createSectorProgressState } from '../../../src/sim/systems/sectorProgress';

class StubClassList {
  private readonly set = new Set<string>();
  contains(cls: string): boolean {
    return this.set.has(cls);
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
  namespaceURI: string | null;
  classList = new StubClassList();
  private _text = '';
  hidden = false;
  disabled = false;
  isConnected = true;
  tabIndex = -1;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  parentNode: StubElement | null = null;
  ownerDocument: StubDocument;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, Array<(e: unknown) => void>>();

  dataset: Record<string, string> = new Proxy(
    {},
    {
      get: (_t, prop: string) => {
        const attrName = `data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
        return this.attrs.get(attrName);
      },
      set: (_t, prop: string, val: string) => {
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
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
    if (name === 'class') this.className = val;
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

  appendChild<T extends StubElement>(child: T): T {
    if (child.parentElement) child.remove();
    child.parentElement = this;
    child.parentNode = this;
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
    this.children.splice(idx, 0, child);
    return child;
  }

  removeChild<T extends StubElement>(child: T): T {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
      child.parentNode = null;
    }
    return child;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') this._text += n;
      else this.appendChild(n);
    }
  }

  remove(): void {
    if (this.parentElement) this.parentElement.removeChild(this);
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    for (const c of this.children) {
      if (c.contains(target)) return true;
    }
    return false;
  }

  closest(selector: string): StubElement | null {
    let cur: StubElement | null = this;
    while (cur) {
      if (matchesSimple(cur, selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  focus(): void {
    this.ownerDocument.activeElement = this;
  }

  addEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(
      type,
      list.filter((entry) => entry !== fn),
    );
  }

  click(): void {
    const evt = {
      type: 'click',
      target: this,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation() {},
    };
    for (const fn of [...(this.listeners.get('click') ?? [])]) fn(evt);
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const parts = selector.split(',').map((s) => s.trim());
    const walk = (node: StubElement) => {
      for (const child of node.children) {
        if (parts.some((p) => matchesSelector(child, p))) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
}

function matchesSimple(el: StubElement, token: string): boolean {
  let rest = token;
  if (rest.startsWith('[')) {
    const m = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(rest);
    if (!m) return false;
    const attr = m[1];
    if (!attr) return false;
    const val = m[2];
    if (val === undefined) return el.hasAttribute(attr);
    return el.getAttribute(attr) === val;
  }
  const tagMatch = /^[a-zA-Z0-9_-]+/.exec(rest);
  if (tagMatch) {
    if (el.tagName.toLowerCase() !== tagMatch[0].toLowerCase()) return false;
    rest = rest.slice(tagMatch[0].length);
  }
  while (rest.length > 0) {
    if (rest.startsWith('.')) {
      const m = /^\.([a-zA-Z0-9_-]+)/.exec(rest);
      const cls = m?.[1];
      if (!m || !cls || !el.classList.contains(cls)) return false;
      rest = rest.slice(m[0].length);
    } else if (rest.startsWith(':not(')) {
      const close = rest.indexOf(')');
      if (close < 0) return false;
      const inner = rest.slice(5, close);
      if (matchesSimple(el, inner)) return false;
      rest = rest.slice(close + 1);
    } else if (rest.startsWith('[')) {
      const close = rest.indexOf(']');
      if (close < 0) return false;
      if (!matchesSimple(el, rest.slice(0, close + 1))) return false;
      rest = rest.slice(close + 1);
    } else {
      return false;
    }
  }
  return true;
}

function matchesSelector(el: StubElement, selector: string): boolean {
  const parts = selector.trim().split(/\s+/);
  const last = parts[parts.length - 1];
  if (!last) return false;
  return matchesSimple(el, last);
}

class StubDocument {
  body: StubElement;
  activeElement: StubElement;
  constructor() {
    this.body = new StubElement('body', this);
    this.activeElement = this.body;
  }
  createElement(tag: string): StubElement {
    return new StubElement(tag, this);
  }
  createElementNS(ns: string, tag: string): StubElement {
    return new StubElement(tag, this, ns);
  }
  querySelector(): null {
    return null;
  }
}

function mountDom() {
  const doc = new StubDocument();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', {
    location: { search: '?test=1' },
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('HTMLElement', StubElement);
  vi.spyOn(gsap, 'killTweensOf').mockImplementation(() => {});
  vi.spyOn(gsap, 'fromTo').mockImplementation(() => ({}) as unknown as gsap.core.Tween);
  return doc;
}

function makeIntents() {
  const openStations: (StationKind | null)[] = [];
  const sounds: string[] = [];
  const intents: HudIntents = {
    command: () => {},
    flow: () => {},
    openStation: (s) => openStations.push(s),
    toggleInventory: () => {},
    settings: () => {},
    uiSound: (n) => sounds.push(n),
  };
  return { intents, openStations, sounds };
}

function makeState(openStation: StationKind | null): HudState {
  return { ...initialHudState(), flow: 'playing', openStation };
}

const liveSims: SimInternal[] = [];

function makeTestSim(seed = 31): SimInternal {
  const sim = createSim({ seed, scene: 'hub' }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const s of liveSims.splice(0)) destroySim(s);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('station panel [TALK] revisit button (src/game/hud/stations/index.ts)', () => {
  test('omits [TALK] button when onTalk is not provided and keeps close flow unchanged', () => {
    mountDom();
    const { intents, openStations } = makeIntents();
    const ui = createUi(intents);
    const panel = createStationPanel(ui, intents);

    panel.update(makeState('merchant'));
    expect(panel.isOpen()).toBe(true);
    expect(panel.dialog.el.querySelector('[data-testid="station-talk-btn"]')).toBeNull();

    const closeBtn = panel.dialog.el.querySelector('[data-key="st:close"]') as unknown as StubElement | null;
    expect(closeBtn).not.toBeNull();
    closeBtn?.click();
    expect(openStations).toEqual([null]);
  });

  test('renders [TALK] in header for NPC operator stations when onTalk is supplied and emits station kind', () => {
    mountDom();
    const { intents, openStations, sounds } = makeIntents();
    const ui = createUi(intents);
    const talkedStations: StationKind[] = [];
    const panel = createStationPanel(ui, intents, {
      onTalk: (station) => talkedStations.push(station),
    });

    for (const op of ['merchant', 'gaffer', 'supervisor'] as const) {
      panel.update(makeState(op));
      const talkBtn = panel.dialog.header.querySelector(
        '[data-testid="station-talk-btn"]',
      ) as unknown as StubElement | null;
      expect(talkBtn).not.toBeNull();
      expect(talkBtn?.textContent).toBe('[TALK]');
      expect(talkBtn?.hidden).toBe(false);

      talkBtn?.click();
    }

    expect(talkedStations).toEqual(['merchant', 'gaffer', 'supervisor']);
    expect(sounds.filter((s) => s === 'open')).toHaveLength(3);
    expect(openStations).toEqual([]);
  });

  test('hides [TALK] on non-NPC stations by default and supports custom canTalk predicate', () => {
    mountDom();
    const { intents } = makeIntents();
    const ui = createUi(intents);
    const talked: StationKind[] = [];
    const defaultPanel = createStationPanel(ui, intents, { onTalk: (s) => talked.push(s) });

    defaultPanel.update(makeState('vending'));
    const defaultTalkBtn = defaultPanel.dialog.el.querySelector(
      '[data-testid="station-talk-btn"]',
    ) as unknown as StubElement | null;
    expect(defaultTalkBtn?.hidden).toBe(true);

    defaultPanel.update(makeState('merchant'));
    expect(defaultTalkBtn?.hidden).toBe(false);

    const customPanel = createStationPanel(ui, intents, {
      onTalk: (s) => talked.push(s),
      canTalk: (s) => s === 'gate',
    });
    customPanel.update(makeState('gate'));
    const customTalkBtn = customPanel.dialog.el.querySelector(
      '[data-testid="station-talk-btn"]',
    ) as unknown as StubElement | null;
    expect(customTalkBtn?.hidden).toBe(false);
    customTalkBtn?.click();
    expect(talked).toEqual(['gate']);
  });
});

describe('seenBeatIds persistence in src/sim/save.ts', () => {
  test('toSave deduplicates seenBeatIds from extras and live sector bridge while preserving legacy hydration', () => {
    const sim = makeTestSim(45);
    const withDupes = toSave(sim, {
      seenBeatIds: [
        'merchant_arrival',
        'supervisor_sector01_briefing',
        'merchant_arrival',
        'gaffer_rig_calibration',
        'supervisor_sector01_briefing',
      ],
    });

    expect(withDupes.seenBeatIds).toEqual([
      'merchant_arrival',
      'supervisor_sector01_briefing',
      'gaffer_rig_calibration',
    ]);

    const parsed = parseSave(JSON.parse(JSON.stringify(withDupes)));
    expect(parsed?.seenBeatIds).toEqual([
      'merchant_arrival',
      'supervisor_sector01_briefing',
      'gaffer_rig_calibration',
    ]);

    const hydrated = parseSaveWithDefaults(JSON.parse(JSON.stringify(withDupes)));
    expect(hydrated?.seenBeatIds).toEqual([
      'merchant_arrival',
      'supervisor_sector01_briefing',
      'gaffer_rig_calibration',
    ]);

    // Live Sector 1 bridge fallback also deduplicates seenBeatIds when extras omits it.
    registerSector1SaveBridge(
      sim.world,
      () => ({
        sectorProgress: {
          clearedZones: [],
          floorCheckpoints: {},
          outpost2GateState: 'locked_zones',
          krollTransitAuthorized: false,
          telemetrySealSigned: false,
        },
        unlockedLoreIds: ['log-sector-01', 'log-sector-01'],
        seenBeatIds: ['gaffer_rig_calibration', 'gaffer_rig_calibration', 'merchant_arrival'],
        dirty: true,
      }),
      () => createSectorProgressState(),
    );

    const liveSave = toSave(sim) as ExtendedSaveData;
    expect(liveSave.seenBeatIds).toEqual(['gaffer_rig_calibration', 'merchant_arrival']);
    expect(liveSave.unlockedLoreIds).toEqual(['log-sector-01']);

    // Default remains [] when omitted.
    const legacy = JSON.parse(JSON.stringify(liveSave)) as Record<string, unknown>;
    delete legacy.seenBeatIds;
    expect(parseSaveWithDefaults(legacy)?.seenBeatIds).toEqual([]);
  });
});
