import { afterEach, describe, expect, test, vi } from 'vitest';
import { registerSheetTab, resetSheetRegistry } from '../../../src/game/hud/character/sheetRegistry';
import { createInventory } from '../../../src/game/hud/inventory';
import type { HudIntents, HudState } from '../../../src/game/hud/state';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';
import type { Item, ItemSlot, Tier } from '../../../src/sim/items/types';
import type { Command } from '../../../src/sim/world/actions';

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
  tabIndex = -1;
  classList = new StubClassList();
  private _text = '';
  hidden = false;
  disabled = false;
  isConnected = true;
  width = 0;
  height = 0;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  parentNode: StubElement | null = null;
  ownerDocument: StubDocument;
  getContext?: (kind: string) => unknown;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, ((e: unknown) => void)[]>();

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

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const child of [...this.children]) {
      child.parentElement = null;
      child.parentNode = null;
    }
    this.children = [];
    this._text = '';
    this.append(...nodes);
  }

  remove(): void {
    if (this.parentElement) this.parentElement.removeChild(this);
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    return this.children.some((c) => c.contains(target));
  }

  closest(selector: string): StubElement | null {
    let cur: StubElement | null = this;
    while (cur) {
      if (matchesSimpleSelector(cur, selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  focus(): void {
    this.ownerDocument.activeElement = this;
  }

  blur(): void {
    if (this.ownerDocument.activeElement === this) this.ownerDocument.activeElement = this.ownerDocument.body;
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

  dispatchEvent(event: { type: string; key?: string; preventDefault?: () => void }): boolean {
    for (const fn of this.listeners.get(event.type) ?? []) {
      fn({
        preventDefault: () => {},
        stopPropagation: () => {},
        ...event,
        target: this,
        currentTarget: this,
      });
    }
    return true;
  }

  click(): void {
    this.dispatchEvent({ type: 'click' });
  }

  querySelector<T extends StubElement = StubElement>(selector: string): T | null {
    return (this.querySelectorAll<T>(selector)[0] ?? null) as T | null;
  }

  querySelectorAll<T extends StubElement = StubElement>(selector: string): T[] {
    const parts = selector.trim().split(/\s+/);
    const out: StubElement[] = [];
    const walk = (node: StubElement) => {
      for (const child of node.children) {
        if (matchesCompoundChain(child, parts)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out as T[];
  }

  compareDocumentPosition(other: StubElement): number {
    if (this === other) return 0;
    if (this.parentElement && this.parentElement === other.parentElement) {
      return this.parentElement.children.indexOf(this) < this.parentElement.children.indexOf(other) ? 4 : 2;
    }
    return 4;
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, right: 320, bottom: 240, width: 320, height: 240 };
  }
}

function matchesSimpleSelector(el: StubElement, selector: string): boolean {
  const attrMatches = [...selector.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)];
  let base = selector.replace(/\[[^\]]+\]/g, '');
  const classes = [...base.matchAll(/\.([a-zA-Z0-9_-]+)/g)].map((m) => m[1] as string);
  base = base.replace(/\.[a-zA-Z0-9_-]+/g, '');
  const idMatch = base.match(/#([a-zA-Z0-9_-]+)/);
  base = base.replace(/#[a-zA-Z0-9_-]+/g, '');
  if (base && el.tagName.toLowerCase() !== base.toLowerCase()) return false;
  if (idMatch && el.id !== idMatch[1]) return false;
  for (const cls of classes) if (!el.classList.contains(cls)) return false;
  for (const [, name, expected] of attrMatches) {
    if (!name) continue;
    if (expected !== undefined) {
      if (el.getAttribute(name) !== expected) return false;
    } else if (!el.hasAttribute(name)) {
      return false;
    }
  }
  return true;
}

function matchesCompoundChain(el: StubElement, parts: string[]): boolean {
  const last = parts[parts.length - 1];
  if (!last || !matchesSimpleSelector(el, last)) return false;
  let cur: StubElement | null = el.parentElement;
  for (let i = parts.length - 2; i >= 0; i--) {
    const part = parts[i] as string;
    while (cur && !matchesSimpleSelector(cur, part)) cur = cur.parentElement;
    if (!cur) return false;
    cur = cur.parentElement;
  }
  return true;
}

class StubDocument {
  documentElement: StubElement;
  body: StubElement;
  activeElement: StubElement;
  hidden = false;
  visibilityState = 'visible';
  private canvasHasWebGL: boolean;

  constructor(canvasHasWebGL: boolean) {
    this.canvasHasWebGL = canvasHasWebGL;
    this.documentElement = new StubElement('html', this);
    this.body = new StubElement('body', this);
    this.documentElement.appendChild(this.body);
    this.activeElement = this.body;
  }

  createElement(tag: string): StubElement {
    const el = new StubElement(tag, this);
    if (tag.toLowerCase() === 'canvas' && this.canvasHasWebGL) {
      el.getContext = (kind: string) =>
        kind === 'webgl2' || kind === 'webgl' ? { getExtension: () => ({ loseContext: () => {} }) } : null;
    }
    return el;
  }

  createElementNS(ns: string, tag: string): StubElement {
    return new StubElement(tag, this, ns);
  }

  createTextNode(text: string): StubElement {
    const el = new StubElement('#text', this);
    el.textContent = text;
    return el;
  }

  addEventListener(): void {}
  removeEventListener(): void {}
}

function makeItem(id: number, over: Partial<Item> = {}): Item {
  return {
    id,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: `Item ${id}`,
    tier: 1 as Tier,
    level: 1,
    weaponClass: 'halberd',
    stats: { damage: 10 },
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 10,
    ...over,
  };
}

function makeState(items: Item[], over: Partial<HudState> = {}): HudState {
  const equipped: Record<ItemSlot, Item | null> = {
    weapon: null,
    head: null,
    chest: null,
    gloves: null,
    boots: null,
    lanyard: null,
  };
  return {
    flow: 'playing',
    scene: 'hub',
    place: 'OUTPOST-04',
    depth: 0,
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
    currencies: { scrip: 100, tape: 10, redactions: 0 },
    kills: 0,
    items,
    equipped,
    sheet: { damage: 20 },
    prompt: null,
    openStation: null,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
    telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0 },
    map: { w: 0, h: 0, tiles: [], rev: 0 },
    me: { x: 0, z: 0, angle: 0 },
    azimuth: 0,
    dots: [],
    barks: [],
    conversation: null,
    collapsePhase: 'idle',
    floats: [],
    loot: [],
    decay: 0,
    settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
    ailments: null,
    passives: null,
    skills: null,
    fps: 0,
    ...over,
  };
}

const origDocument = globalThis.document;
const origWindow = globalThis.window;
const origHTMLElement = globalThis.HTMLElement;

function installStubDom(canvasHasWebGL: boolean): StubDocument {
  const doc = new StubDocument(canvasHasWebGL);
  (globalThis as Record<string, unknown>).document = doc;
  (globalThis as Record<string, unknown>).HTMLElement = StubElement;
  (globalThis as Record<string, unknown>).window = {
    location: { search: '?test=1' },
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  return doc;
}

afterEach(() => {
  vi.restoreAllMocks();
  resetSheetRegistry();
  (globalThis as Record<string, unknown>).document = origDocument;
  (globalThis as Record<string, unknown>).window = origWindow;
  (globalThis as Record<string, unknown>).HTMLElement = origHTMLElement;
});

describe('inventory.ts bagLogic & rigViewport wiring', () => {
  test('renders bag filter pills (ALL, GEAR, AUGMENTATIONS, JUNK), deterministic sort, lock/scrap actions, and 2D rig fallback when canvas.getContext is unavailable', () => {
    installStubDom(false);
    const commands: Command[] = [];
    const intents: HudIntents = {
      command: (c) => commands.push(c),
      flow: () => {},
      openStation: () => {},
      toggleInventory: () => {},
      settings: () => {},
      uiSound: () => {},
    };
    const inv = createInventory(createUi(intents), intents, () => {});
    const el = inv.dialog.el as unknown as StubElement;

    const weaponLow = makeItem(1, { kind: 'weapon', tier: 2, level: 3, value: 80 });
    const chestHigh = makeItem(2, {
      kind: 'chest',
      weaponClass: null,
      tier: 5,
      level: 2,
      value: 300,
      locked: true,
      junk: true,
    });
    const lensMod = makeItem(3, {
      kind: 'lens',
      weaponClass: null,
      tier: 3,
      level: 10,
      value: 120,
      stats: { critPct: 60 },
      junk: true,
    });
    const skillCue = makeItem(4, {
      kind: 'cue',
      weaponClass: null,
      tier: 4,
      level: 6,
      value: 200,
      grantedSkills: ['phase_step'],
    });
    const originalItems = [weaponLow, chestHigh, lensMod, skillCue];

    inv.setOpen(true);
    inv.update(makeState(originalItems, { openStation: 'proptable' }));

    // Fallback 2D silhouette is shown in stub DOM; 3D rig-viewport is NOT mounted
    const fallback = el.querySelector('[data-testid="rig-viewport-fallback"]');
    expect(fallback?.hidden).toBe(false);
    expect(el.querySelector('[data-testid="rig-viewport"]')).toBeNull();

    // Filter pills exist with expected labels and ALL is active initially
    const filterIds = ['all', 'gear', 'augmentations', 'junk'] as const;
    expect(filterIds.map((id) => el.querySelector(`[data-testid="bag-filter-${id}"]`)?.textContent)).toEqual([
      'ALL',
      'GEAR',
      'AUGMENTATIONS',
      'JUNK',
    ]);
    expect(el.querySelector('[data-testid="bag-filter-all"]')?.getAttribute('aria-pressed')).toBe('true');

    // Initial RARITY sort orders [2 (T5), 4 (T4), 3 (T3), 1 (T2)]
    const bagIds = () => el.querySelectorAll('.bag-item').map((n) => Number(n.getAttribute('data-item-id')));
    expect(el.querySelector('[data-testid="bag-sort"]')?.textContent).toBe('SORT: RARITY');
    expect(bagIds()).toEqual([2, 4, 3, 1]);

    // Cycle sort: RARITY -> POWER -> [3 (660), 2 (564), 4 (512), 1 (276)]
    el.querySelector('[data-testid="bag-sort"]')?.click();
    expect(el.querySelector('[data-testid="bag-sort"]')?.textContent).toBe('SORT: POWER');
    expect(bagIds()).toEqual([3, 2, 4, 1]);

    // Cycle sort: POWER -> SLOT -> [1 (weapon), 2 (chest), 3 (lens), 4 (cue)]
    el.querySelector('[data-testid="bag-sort"]')?.click();
    expect(el.querySelector('[data-testid="bag-sort"]')?.textContent).toBe('SORT: SLOT');
    expect(bagIds()).toEqual([1, 2, 3, 4]);

    // Filter pills narrow visible items without mutating originalItems
    el.querySelector('[data-testid="bag-filter-gear"]')?.click();
    expect(bagIds()).toEqual([1, 2]);
    el.querySelector('[data-testid="bag-filter-augmentations"]')?.click();
    expect(bagIds()).toEqual([3, 4]);
    el.querySelector('[data-testid="bag-filter-junk"]')?.click();
    expect(bagIds()).toEqual([3]);
    expect(originalItems.map((i) => i.id)).toEqual([1, 2, 3, 4]);

    // Inspect item 2, unlock and scrap. Only deliberate equip sends a third command.
    el.querySelector('[data-testid="bag-filter-all"]')?.click();
    const chestCell = el.querySelector('[data-item-id="2"]');
    expect(chestCell?.getAttribute('data-locked')).toBe('true');
    chestCell?.dispatchEvent({ type: 'focus' });

    const lockBtn = el.querySelector('[data-testid="insp-lock"]');
    expect(lockBtn?.textContent).toBe('UNLOCK');
    lockBtn?.click();
    el.querySelector('[data-key="insp:scrap"]')?.click();
    chestCell?.click();
    expect(commands).toHaveLength(2);
    chestCell?.dispatchEvent({ type: 'dblclick' });

    expect(commands).toEqual([
      { type: 'toggle_lock', itemId: 2 },
      { type: 'scrap', itemId: 2 },
      { type: 'equip', itemId: 2 },
    ]);

    inv.dispose();
  });

  test('lazily mounts rigViewport when WebGL canvas is available, pauses on close and tab switch, and disposes cleanly', async () => {
    installStubDom(true);
    registerSheetTab({ id: 'codex', label: 'CODEX', mount: () => undefined });
    const intents: HudIntents = {
      command: () => {},
      flow: () => {},
      openStation: () => {},
      toggleInventory: () => {},
      settings: () => {},
      uiSound: () => {},
    };
    const inv = createInventory(createUi(intents), intents, () => {});
    const el = inv.dialog.el as unknown as StubElement;

    // Lazy: before first open, rigViewport is not mounted yet
    expect(el.querySelector('[data-testid="rig-viewport"]')).toBeNull();

    // Open -> lazily mounts rigViewport, hides 2D fallback, marks active
    inv.setOpen(true);
    inv.update(makeState([makeItem(1)]));
    inv.setOpen(false);
    await import('../../../src/game/hud/character/rigViewport');
    expect(el.querySelector('[data-testid="rig-viewport"]')).toBeNull();
    inv.setOpen(true);
    await vi.waitFor(() => expect(el.querySelector('[data-testid="rig-viewport"]')).not.toBeNull());
    const rigEl = el.querySelector('[data-testid="rig-viewport"]');
    expect(rigEl).not.toBeNull();
    expect(rigEl?.getAttribute('data-rig-active')).toBe('1');
    expect(el.querySelector('[data-testid="rig-viewport-fallback"]')?.hidden).toBe(true);

    // Switching to an extension tab pauses the 3D rig viewport; switching back resumes it
    el.querySelector('[data-key="inv:tab:codex"]')?.click();
    expect(rigEl?.getAttribute('data-rig-active')).toBe('0');
    el.querySelector('[data-key="inv:tab:character-gear"]')?.click();
    expect(rigEl?.getAttribute('data-rig-active')).toBe('1');

    // Closing inventory pauses rigViewport immediately
    inv.setOpen(false);
    expect(rigEl?.getAttribute('data-rig-active')).toBe('0');

    // Disposing removes rigViewport from DOM
    inv.dispose();
    expect(el.querySelector('[data-testid="rig-viewport"]')).toBeNull();
  });
});

// This stub has DOM nodes but no GPU. Exercise the real viewport with its headless renderer.
vi.mock(import('../../../src/game/hud/character/rigViewport/renderer'), async (original) => {
  const { createPreviewRenderer } = await original();
  return {
    createPreviewRenderer: (options, _canvas, width, height, disposed, fail, prepare) =>
      createPreviewRenderer(options, null, width, height, disposed, fail, prepare),
  };
});
