import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  BAG_FILTERS,
  BAG_SORTS,
  buildBagGridCells,
  computeItemPower,
  cycleBagSort,
  filterBagItems,
  sortBagItems,
} from '../../../src/game/hud/character/bagLogic';
import { formatChassisProfileLabel } from '../../../src/game/hud/character/characterMath';
import {
  listSheetDrawers,
  listSheetTabs,
  registerSheetDrawer,
  registerSheetTab,
  resetSheetRegistry,
} from '../../../src/game/hud/character/sheetRegistry';
import { createInventory } from '../../../src/game/hud/inventory';
import { compareStats } from '../../../src/game/hud/itemview';
import type { HudIntents, HudState } from '../../../src/game/hud/state';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';
import { type Command, noActions } from '../../../src/sim/actions';
import { createSim } from '../../../src/sim/create';
import { scrapValue } from '../../../src/sim/economy';
import { CURRENCY_NAMES } from '../../../src/sim/items/currencyNames';
import { INVENTORY_CAPACITY, type Item, type ItemSlot, type Tier } from '../../../src/sim/items/types';
import { step } from '../../../src/sim/step';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { Inventory } from '../../../src/sim/traits';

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

  compareDocumentPosition(other: StubElement): number {
    if (this === other) return 0;
    if (this.parentElement && this.parentElement === other.parentElement) {
      return this.parentElement.children.indexOf(this) < this.parentElement.children.indexOf(other) ? 4 : 2;
    }
    return 4;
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

  constructor() {
    this.documentElement = new StubElement('html', this);
    this.body = new StubElement('body', this);
    this.documentElement.appendChild(this.body);
    this.activeElement = this.body;
  }

  createElement(tag: string): StubElement {
    return new StubElement(tag, this);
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
    stats: { damage: 12 },
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 25,
    ...over,
  };
}

function makeHudState(items: Item[], over: Partial<HudState> = {}): HudState {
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
    hp: 120,
    hpMax: 150,
    energy: 80,
    energyMax: 100,
    compliance: 10,
    friction: 24,
    streak: 0,
    stims: 2,
    currencies: { scrip: 350, tape: 18, redactions: 4 },
    kills: 0,
    items,
    equipped,
    sheet: { damage: 24, armor: 15 },
    character: {
      level: 5,
      xp: 60,
      xpNext: 120,
      weaponClass: 'halberd',
      hasWeapon: true,
      chassisProfileId: 'arc_technician',
    },
    prompt: null,
    openStation: null,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
    telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0, bestDepth: 0 },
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

function installStubDom(): StubDocument {
  const doc = new StubDocument();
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

describe('sim deterministic commands: unsocket, toggle_junk, salvage_junk, assign_skill gating', () => {
  test('socket & unsocket move augmentations cleanly between bag and Rig Frame while respecting bag capacity', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    const inv = sim.world.get(Inventory);
    expect(inv).toBeDefined();
    if (!inv) return;

    const lens = makeItem(501, {
      kind: 'lens',
      weaponClass: null,
      name: 'Sodium Prism',
      tier: 4,
      stats: { critPct: 12 },
      effects: ['sodium_overdrive'],
    });
    const frame = makeItem(500, {
      kind: 'chest',
      weaponClass: null,
      name: 'Rig Frame Mk-V',
      tier: 5,
      stats: { armor: 20 },
      sockets: { lens: null, cue: null },
    });
    inv.equipped.chest = frame;
    inv.items = [lens];

    // Inline socket works without standing near proptable
    const a1 = noActions();
    a1.commands.push({ type: 'socket', frameId: frame.id, gemId: lens.id });
    step(sim, a1);

    expect(frame.sockets?.lens?.id).toBe(lens.id);
    expect(inv.items.some((it) => it.id === lens.id)).toBe(false);

    // Unsocket returns lens cleanly to bag in one step
    const a2 = noActions();
    a2.commands.push({ type: 'unsocket', frameId: frame.id, socketSlot: 'lens' });
    step(sim, a2);

    expect(frame.sockets?.lens).toBeNull();
    expect(inv.items.some((it) => it.id === lens.id)).toBe(true);

    // Re-socket then fill bag to capacity -> unsocket must be a safe no-op
    const a3 = noActions();
    a3.commands.push({ type: 'socket', frameId: frame.id, gemId: lens.id });
    step(sim, a3);
    while (inv.items.length < INVENTORY_CAPACITY) {
      inv.items.push(makeItem(1000 + inv.items.length));
    }
    const a4 = noActions();
    a4.commands.push({ type: 'unsocket', frameId: frame.id, socketSlot: 'lens' });
    step(sim, a4);
    expect(frame.sockets?.lens?.id).toBe(lens.id);
    expect(inv.items).toHaveLength(INVENTORY_CAPACITY);
  });

  test('toggle_junk flips junk on unlocked items, rejects locked items, and lock clears junk', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    const inv = sim.world.get(Inventory);
    expect(inv).toBeDefined();
    if (!inv) return;

    const unlocked = makeItem(601, { locked: false });
    const locked = makeItem(602, { locked: true });
    inv.items = [unlocked, locked];

    const a1 = noActions();
    a1.commands.push({ type: 'toggle_junk', itemId: unlocked.id });
    a1.commands.push({ type: 'toggle_junk', itemId: locked.id });
    step(sim, a1);

    expect(unlocked.junk).toBe(true);
    expect(locked.junk).toBe(false);

    // Locking an item that was marked junk clears junk immediately
    const a2 = noActions();
    a2.commands.push({ type: 'toggle_lock', itemId: unlocked.id });
    step(sim, a2);

    expect(unlocked.locked).toBe(true);
    expect(unlocked.junk).toBe(false);
  });

  test('salvage_junk pays for each unlocked junk item exactly what scrapping it alone pays', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    const inv = sim.world.get(Inventory);
    expect(inv).toBeDefined();
    if (!inv) return;

    const junk1 = makeItem(701, { value: 40, tier: 2, level: 3, junk: true });
    const junk2 = makeItem(702, { value: 75, tier: 3, level: 5, junk: true });
    const lockedJunkAttempt = makeItem(703, { value: 500, tier: 5, level: 10, locked: true, junk: true });
    const keeper = makeItem(704, { value: 60, tier: 2, level: 4, junk: false });
    inv.items = [junk1, junk2, lockedJunkAttempt, keeper];
    const startScrip = inv.currencies.scrip;
    const startTape = inv.currencies.tape;

    const a = noActions();
    a.commands.push({ type: 'salvage_junk' });
    step(sim, a);

    expect(inv.items.map((it) => it.id)).toEqual([703, 704]);
    expect(inv.currencies.scrip).toBe(startScrip);
    expect(inv.currencies.tape).toBe(startTape + scrapValue(junk1) + scrapValue(junk2));
  });

  test('assign_skill routes through assignSkillToSlot and gates ineligible skills cleanly', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    const loadoutBefore = getSkillLoadout(sim).slots.map((s) => s.skillId);

    const a = noActions();
    // void_shutter is not granted by default level-1 starter kit
    a.commands.push({ type: 'assign_skill', slot: 2, skillId: 'void_shutter' });
    step(sim, a);

    const loadoutAfter = getSkillLoadout(sim).slots.map((s) => s.skillId);
    expect(loadoutAfter).toEqual(loadoutBefore);
  });
});

describe('bagLogic unified filters (ALL/GEAR/AUGMENTATIONS/JUNK) & deterministic sorts (RARITY/POWER/SLOT)', () => {
  const sword = makeItem(10, { kind: 'weapon', tier: 3, level: 5, stats: { damage: 30 } });
  const armor = makeItem(20, { kind: 'chest', weaponClass: null, tier: 5, level: 2, stats: { armor: 18 } });
  const lens = makeItem(30, { kind: 'lens', weaponClass: null, tier: 4, level: 4, stats: { critPct: 10 } });
  const cue = makeItem(40, { kind: 'cue', weaponClass: null, tier: 2, level: 3, junk: true });
  const lockedJunk = makeItem(50, {
    kind: 'boots',
    weaponClass: null,
    tier: 1,
    level: 1,
    locked: true,
    junk: true,
  });
  const bag = [sword, armor, lens, cue, lockedJunk];

  test('exports unified filters, sorts, and sort cycling', () => {
    expect(BAG_FILTERS).toEqual(['ALL', 'GEAR', 'AUGMENTATIONS', 'JUNK']);
    expect(BAG_SORTS).toEqual(['RARITY', 'POWER', 'SLOT']);
    expect(cycleBagSort('RARITY')).toBe('POWER');
    expect(cycleBagSort('POWER')).toBe('SLOT');
    expect(cycleBagSort('SLOT')).toBe('RARITY');
  });

  test('filters ALL, GEAR, AUGMENTATIONS, and JUNK without mutating input', () => {
    const before = bag.map((i) => i.id);
    expect(filterBagItems(bag, 'ALL').map((i) => i.id)).toEqual([10, 20, 30, 40, 50]);
    expect(filterBagItems(bag, 'GEAR').map((i) => i.id)).toEqual([10, 20, 50]);
    expect(filterBagItems(bag, 'AUGMENTATIONS').map((i) => i.id)).toEqual([30, 40]);
    expect(filterBagItems(bag, 'JUNK').map((i) => i.id)).toEqual([40]);
    expect(bag.map((i) => i.id)).toEqual(before);
  });

  test('sorts deterministically by RARITY, POWER, and SLOT with ascending id tie-break', () => {
    expect(sortBagItems(bag, 'RARITY').map((i) => i.id)).toEqual([20, 30, 10, 40, 50]);
    expect(sortBagItems(bag, 'SLOT').map((i) => i.id)).toEqual([10, 20, 50, 30, 40]);
    const byPower = sortBagItems(bag, 'POWER');
    for (let i = 1; i < byPower.length; i++) {
      expect(computeItemPower(byPower[i - 1] as Item)).toBeGreaterThanOrEqual(
        computeItemPower(byPower[i] as Item),
      );
    }
    const cells = buildBagGridCells(bag, 'GEAR', 'SLOT', 6);
    expect(cells).toHaveLength(6);
    expect(cells.slice(0, 3).map((c) => c.item?.id)).toEqual([10, 20, 50]);
    expect(cells[3]?.item).toBeNull();
  });
});

describe('stat-delta comparison math & sheetRegistry lifecycle', () => {
  test('compareStats returns exact positive and negative deltas', () => {
    const equipped = makeItem(1, {
      stats: { damage: 20, armor: 10 },
      affixes: [{ id: 'a', stat: 'critPct', value: 5, paradox: false }],
    });
    const candidate = makeItem(2, {
      stats: { damage: 32, armor: 4 },
      affixes: [{ id: 'b', stat: 'critPct', value: 5, paradox: false }],
    });
    expect(compareStats(candidate, equipped)).toEqual([
      { stat: 'damage', delta: 12 },
      { stat: 'armor', delta: -6 },
    ]);
  });

  test('registerSheetTab & registerSheetDrawer sort deterministically and dispose cleanly', () => {
    const unregB = registerSheetTab({ id: 'codex', label: 'CODEX', order: 20, mount: () => undefined });
    const unregA = registerSheetTab({
      id: 'cosmetics',
      label: 'COSMETICS',
      order: 10,
      mount: () => undefined,
    });
    const unregD = registerSheetDrawer({ id: 'presets', label: 'PRESETS', mount: () => undefined });

    expect(listSheetTabs().map((t) => t.id)).toEqual(['cosmetics', 'codex']);
    expect(listSheetDrawers().map((d) => d.id)).toEqual(['presets']);

    unregA();
    expect(listSheetTabs().map((t) => t.id)).toEqual(['codex']);

    unregB();
    unregD();
    expect(listSheetTabs()).toEqual([]);
    expect(listSheetDrawers()).toEqual([]);
  });
});

describe('Unified 3-column sheet DOM integration & Chassis Profile terminology guard', () => {
  test('renders 3 columns, Chassis Profile badge (zero "class" strings), Detailed Stats Drawer, Socket Drawer, Comparison Tooltip, Salvage Junk, and Extension Tab', () => {
    installStubDom();
    const commands: Command[] = [];
    const intents: HudIntents = {
      command: (c) => commands.push(c),
      flow: () => {},
      openStation: () => {},
      toggleInventory: () => {},
      settings: () => {},
      uiSound: () => {},
    };

    let extUpdates = 0;
    let extDisposed = false;
    registerSheetTab({
      id: 'loadout-presets',
      label: 'LOADOUT PRESETS',
      mount: ({ root }) => {
        const p = document.createElement('p');
        p.textContent = 'PRESET SLOT A';
        root.append(p);
        return {
          update: () => {
            extUpdates += 1;
          },
          dispose: () => {
            extDisposed = true;
          },
        };
      },
    });

    const inv = createInventory(createUi(intents), intents, () => {});
    const el = inv.dialog.el as unknown as StubElement;

    const mountedLens = makeItem(90, { kind: 'lens', weaponClass: null, name: 'Cyan Optic', tier: 4 });
    const bagCue = makeItem(91, { kind: 'cue', weaponClass: null, name: 'Budget Cue', tier: 3 });
    const equippedWeapon = makeItem(100, {
      kind: 'weapon',
      name: 'Arc Baton',
      tier: 3,
      level: 4,
      stats: { damage: 20, critPct: 8 },
    });
    const equippedChest = makeItem(101, {
      kind: 'chest',
      weaponClass: null,
      name: 'Rig Frame V',
      tier: 5,
      level: 6,
      sockets: { lens: mountedLens, cue: null },
      effects: ['sodium_overdrive'],
    });
    const bagWeapon = makeItem(102, {
      kind: 'weapon',
      name: 'Rail Rifle',
      tier: 4,
      level: 6,
      stats: { damage: 34, critPct: 3 },
      junk: false,
    });
    const junkBoots = makeItem(103, {
      kind: 'boots',
      weaponClass: null,
      name: 'Worn Treads',
      tier: 1,
      level: 1,
      value: 15,
      junk: true,
    });

    inv.setOpen(true);
    inv.update(
      makeHudState([bagWeapon, bagCue, junkBoots], {
        equipped: {
          weapon: equippedWeapon,
          head: null,
          chest: equippedChest,
          gloves: null,
          boots: null,
          lanyard: null,
        },
      }),
    );

    // All 3 columns rendered simultaneously
    expect(el.querySelector('[data-testid="inv-col-character"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="inv-col-paperdoll"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="inv-col-bag"]')).not.toBeNull();

    // Chassis Profile badge & zero occurrences of "class"
    expect(formatChassisProfileLabel('vanguard_breacher')).toBe('VANGUARD BREACHER');
    expect(formatChassisProfileLabel('arc_technician')).toBe('ARC TECHNICIAN');
    expect(formatChassisProfileLabel('optic_marksman')).toBe('OPTIC MARKSMAN');
    expect(el.querySelector('[data-testid="ucs-chassis-profile"]')?.textContent).toContain('ARC TECHNICIAN');
    expect(el.textContent).not.toMatch(/\bclass\b/i);

    // Detailed Stats Drawer toggles cleanly
    const drawerToggle = el.querySelector('[data-testid="detailed-stats-toggle"]');
    const drawer = el.querySelector('[data-testid="detailed-stats-drawer"]');
    expect(drawerToggle?.getAttribute('aria-expanded')).toBe('false');
    expect(drawer?.hidden).toBe(true);
    drawerToggle?.click();
    expect(drawerToggle?.getAttribute('aria-expanded')).toBe('true');
    expect(drawer?.hidden).toBe(false);
    expect(el.querySelector('[data-testid="ucs-detail-entropy"]')?.textContent).toBe('24%');

    // Socket pips & inline Augmentation Socket Drawer
    expect(el.querySelector('[data-testid="slot-socket-pips-chest"]')?.textContent).toBe('●○');
    el.querySelector('[data-slot="chest"]')?.click();
    const socketDrawer = el.querySelector('[data-testid="augmentation-socket-drawer"]');
    expect(socketDrawer?.hidden).toBe(false);
    el.querySelector('[data-testid="unsocket-lens"]')?.click();
    el.querySelector('[data-testid="socket-gem-91"]')?.click();

    // Side-by-Side Comparison Tooltip renders green (+) and red (-) deltas
    el.querySelector('[data-item-id="102"]')?.dispatchEvent({ type: 'focus' });
    const deltas = el.querySelector('[data-testid="comparison-deltas"]');
    expect(deltas?.querySelector('[data-delta-stat="damage"]')?.getAttribute('data-delta-dir')).toBe('up');
    expect(deltas?.querySelector('[data-delta-stat="critPct"]')?.getAttribute('data-delta-dir')).toBe('down');

    // Quick Salvage Junk button & currency footer
    const salvageBtn = el.querySelector('[data-testid="bag-salvage-junk"]');
    expect(salvageBtn?.textContent).toBe('SALVAGE JUNK (1)');
    expect(salvageBtn?.disabled).toBe(false);
    salvageBtn?.click();
    expect(el.querySelector('[data-testid="currency-scrip"]')?.textContent).toBe('350');
    expect(el.querySelector('[data-testid="currency-tape"]')?.textContent).toBe('18');
    expect(el.querySelector('[data-testid="currency-redactions"]')?.textContent).toBe('4');
    expect(el.querySelectorAll('.ucs-currency-label').map((label) => label.textContent)).toEqual(
      [CURRENCY_NAMES.scrip, CURRENCY_NAMES.tape, CURRENCY_NAMES.redactions].map((n) => n.toUpperCase()),
    );

    expect(commands).toEqual([
      { type: 'unsocket', frameId: 101, socketSlot: 'lens' },
      { type: 'socket', frameId: 101, gemId: 91 },
      { type: 'salvage_junk' },
    ]);

    // Extension tab received updates and disposes cleanly
    expect(el.querySelector('[data-testid="sheet-tab-loadout-presets"]')).not.toBeNull();
    expect(extUpdates).toBeGreaterThan(0);
    inv.dispose();
    expect(extDisposed).toBe(true);
  });
});
