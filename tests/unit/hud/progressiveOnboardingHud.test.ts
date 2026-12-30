import gsap from 'gsap';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CameraRig } from '../../../src/game/camera';
import {
  buildHubBountiesSnapshot,
  buildStashPanelViewModel,
} from '../../../src/game/contracts/outpostSnapshots';
import { createHubInteractionRouter } from '../../../src/game/game/hubInteractionRouter';
import { createActionDock } from '../../../src/game/hud/actionDock';
import { createCurrencies } from '../../../src/game/hud/currencies';
import { createDockMeters } from '../../../src/game/hud/dockMeters';
import { createHints } from '../../../src/game/hud/hints';
import { createHubBountyPanel } from '../../../src/game/hud/hubBountyPanel/panel';
import { initialHudState } from '../../../src/game/hud/index';
import { createBagToolbar } from '../../../src/game/hud/inventory/bagToolbar';
import { createMinimap } from '../../../src/game/hud/minimap';
import { createStashPanel } from '../../../src/game/hud/stashPanel/panel';
import type { HudIntents, HudState } from '../../../src/game/hud/state';
import type { StationCtx } from '../../../src/game/hud/stations/common';
import { buildGate } from '../../../src/game/hud/stations/gate';
import { buildMerchant } from '../../../src/game/hud/stations/merchant';
import { createUi } from '../../../src/game/hud/ui';
import { createHubLabels } from '../../../src/game/hudSync/hubLabels';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import type { Item } from '../../../src/sim/items';
import { createPrologueState } from '../../../src/sim/systems';
import { advanceShiftIntro, createShiftIntro } from '../../../src/sim/world/shiftIntro';

class StubClassList {
  private readonly set = new Set<string>();
  add(...names: string[]): void {
    for (const n of names) if (n) this.set.add(n);
  }
  remove(...names: string[]): void {
    for (const n of names) this.set.delete(n);
  }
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
  width = 0;
  height = 0;
  value = '1';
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
      get: (_t, prop: string) =>
        this.attrs.get(`data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`),
      set: (_t, prop: string, val: string) => {
        this.attrs.set(`data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`, String(val));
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
      get: (obj, prop: string) => (prop in obj ? obj[prop] : (this.styles.get(prop) ?? '')),
    },
  );

  constructor(tag: string, docRef: StubDocument, ns: string | null = 'http://www.w3.org/1999/xhtml') {
    this.tagName = ns === 'http://www.w3.org/2000/svg' ? tag : tag.toUpperCase();
    this.nodeName = this.tagName;
    this.namespaceURI = ns;
    this.ownerDocument = docRef;
  }

  get textContent(): string {
    return this.children.length === 0
      ? this._text
      : this._text + this.children.map((c) => c.textContent).join('');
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
  getContext(): null {
    return null;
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
    return this.attrs.has(name) || (name === 'hidden' && this.hidden);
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
    return target === this || this.children.some((c) => c.contains(target));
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
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((entry) => entry !== fn),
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
    if (!m?.[1]) return false;
    return m[2] === undefined ? el.hasAttribute(m[1]) : el.getAttribute(m[1]) === m[2];
  }
  const tagMatch = /^[a-zA-Z0-9_-]+/.exec(rest);
  if (tagMatch) {
    if (el.tagName.toLowerCase() !== tagMatch[0].toLowerCase()) return false;
    rest = rest.slice(tagMatch[0].length);
  }
  while (rest.length > 0) {
    if (rest.startsWith('.')) {
      const m = /^\.([a-zA-Z0-9_-]+)/.exec(rest);
      if (!m?.[1] || !el.classList.contains(m[1])) return false;
      rest = rest.slice(m[0].length);
    } else if (rest.startsWith('[')) {
      const close = rest.indexOf(']');
      if (close < 0 || !matchesSimple(el, rest.slice(0, close + 1))) return false;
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
  return last ? matchesSimple(el, last) : false;
}

class StubDocument {
  body: StubElement;
  head: StubElement;
  activeElement: StubElement;
  constructor() {
    this.body = new StubElement('body', this);
    this.head = new StubElement('head', this);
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

const liveSims: SimInternal[] = [];

function makeSim(scene: 'hub' | 'tenement' = 'hub', depth = 0): SimInternal {
  const sim = createSim({ seed: 11, scene, depth }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

function makeItem(id: number, name = `Item ${id}`): Item {
  return {
    id,
    kind: 'weapon',
    base: 'baton',
    name,
    weaponClass: 'baton',
    tier: 1,
    level: 1,
    stats: { damage: 10 },
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 10,
  };
}

function makeIntents(): HudIntents {
  return {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
  };
}

function makeHudState(overrides: Partial<HudState> = {}): HudState {
  return {
    ...initialHudState(),
    flow: 'playing',
    scene: 'hub',
    ...overrides,
  };
}

beforeEach(() => {
  const doc = new StubDocument();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', {
    location: { search: '' },
    innerHeight: 900,
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: true }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('HTMLElement', StubElement);
  vi.spyOn(gsap, 'killTweensOf').mockImplementation(() => {});
  vi.spyOn(gsap, 'fromTo').mockImplementation(() => ({}) as unknown as gsap.core.Tween);
  vi.spyOn(gsap, 'to').mockImplementation(() => ({}) as unknown as gsap.core.Tween);
});

afterEach(() => {
  for (const s of liveSims.splice(0)) destroySim(s);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Stage 1 Outpost-04 NPC & vendor onboarding', () => {
  // Scenario: First Outpost-04 vendor and supervisor talks do not hijack with modals
  test('Kroll and Pell first talks during Stage 1 shiftIntro do not auto-open panels; repeat visits leave bounties closed until taught', () => {
    const sim = makeSim('hub', 0);
    sim.prologue = createPrologueState({ skipPrologue: true });
    sim.shiftIntro = advanceShiftIntro(createShiftIntro(), 'arrived');

    let conversationOpen = false;
    const openedStations: string[] = [];
    const openedBounties = vi.fn();
    const greeted: Array<{ station: string; knot?: string }> = [];

    const router = createHubInteractionRouter({
      training: () => 0,
      sim,
      hud: {
        toggleCalibrationBench: vi.fn(),
        updateCalibrationBench: vi.fn(),
        setOutpostPanelCallbacks: vi.fn(),
        capturesInput: () => false,
        toggleBounties: openedBounties,
        updateBounties: vi.fn(),
      },
      openStationPanel: (st) => openedStations.push(st),
      greetOperator: (st, knot) => {
        // A plain greeting is one spoken line; only a talk asks something back.
        if (knot?.startsWith('greet_')) return;
        greeted.push({ station: st, knot });
        conversationOpen = true;
      },
      hasActiveConversation: () => conversationOpen,
    });

    router.openHubStation('supervisor', false);
    expect(greeted[0]).toEqual({ station: 'supervisor', knot: 'ch01_kroll_briefing' });
    expect(router.getPendingFallback()).toBeNull();
    router.syncConversationHandoff(true);
    conversationOpen = false;
    router.syncConversationHandoff(null);
    expect(openedBounties).not.toHaveBeenCalled();

    router.openHubStation('supervisor', false);
    expect(openedBounties).not.toHaveBeenCalled();

    router.openHubStation('merchant', false);
    expect(greeted[1]?.station).toBe('merchant');
    expect(router.getPendingFallback()).toBeNull();
    router.syncConversationHandoff(true);
    conversationOpen = false;
    router.syncConversationHandoff(null);
    expect(openedStations).toEqual([]);

    router.openHubStation('merchant', false);
    expect(openedStations).toEqual(['merchant']);
  });

  test('hubLabels suppresses distant secondary stations during Stage 1 active shiftIntro unless nearby', () => {
    const project = () => ({ ok: true, x: 200, y: 150 });
    const hubLabels = createHubLabels(project, undefined);
    const rig = {} as CameraRig;
    const vp = { w: 800, h: 600 };
    const stations = [
      { kind: 'supervisor' as const, x: 0, z: 0 },
      { kind: 'merchant' as const, x: 5, z: 0 },
      { kind: 'gate' as const, x: 10, z: 0 },
      { kind: 'vending' as const, x: 20, z: 0 },
      { kind: 'proptable' as const, x: 25, z: 0 },
      { kind: 'dubbing' as const, x: 30, z: 0 },
      { kind: 'gaffer' as const, x: 35, z: 0 },
    ];

    const stage1 = hubLabels(
      stations,
      true,
      '',
      true,
      rig,
      vp,
      undefined,
      { x: 0, z: 0 },
      true,
      'kroll_briefing',
      undefined,
      1,
    );
    expect(stage1.map((l) => l.kind)).toEqual(['supervisor', 'merchant', 'gate']);

    const nearVending = hubLabels(
      stations,
      true,
      'vending',
      true,
      rig,
      vp,
      undefined,
      { x: 20, z: 0 },
      true,
      'kroll_briefing',
      undefined,
      1,
    );
    expect(nearVending.map((l) => l.kind)).toContain('vending');

    const completed = hubLabels(
      stations,
      true,
      '',
      true,
      rig,
      vp,
      undefined,
      { x: 0, z: 0 },
      true,
      'complete',
      undefined,
      1,
    );
    expect(completed).toHaveLength(stations.length);
  });

  test('buildMerchant hides SELL FROM BAG when empty, shows compact starter view + calm 0-scrip banner at Stage 1', () => {
    const intents = makeIntents();
    const ui = createUi(intents);
    const stock = Array.from({ length: 6 }, (_, i) => ({
      item: makeItem(i + 1, `Stock Item ${i + 1}`),
      price: 25 + i * 10,
      currency: 'scrip' as const,
    }));
    const local = { frameId: null, gemId: null, dubId: null };
    let refreshed = 0;

    const makeCtx = (overrides: Partial<HudState>): StationCtx => ({
      ui,
      intents,
      s: makeHudState({
        currencies: { scrip: 0, tape: 0, redactions: 0 },
        items: [],
        stock: { merchant: stock, gaffer: [], supervisor: [], gamblePrice: 40, stimPrice: 15 },
        ...overrides,
      }),
      local,
      refresh: () => {
        refreshed++;
      },
    });

    const firstVisit = document.createElement('div');
    firstVisit.append(...buildMerchant(makeCtx({ onboardingStage: 1, depth: 0, training: 0 })));
    expect(firstVisit.querySelector('[data-testid="buy-stim"]')).not.toBeNull();
    expect(firstVisit.querySelector('[data-testid="buy-merchant-0"]')).toBeNull();
    const stage1Container = document.createElement('div');
    stage1Container.append(...buildMerchant(makeCtx({ onboardingStage: 1 })));

    expect(stage1Container.textContent).not.toContain('SELL FROM BAG');
    const hint = stage1Container.querySelector('[data-testid="merchant-zero-scrip-hint"]');
    expect(hint?.textContent).toBe('Earn Scrip in Corroded Noir (Zone 1) to buy supplies and stims.');
    expect(stage1Container.querySelectorAll('[data-refusal]')).toHaveLength(0);
    const firstBuy = stage1Container.querySelector(
      '[data-testid="buy-merchant-0"]',
    ) as HTMLButtonElement | null;
    expect(firstBuy?.getAttribute('aria-disabled')).toBe('true');
    expect(firstBuy?.getAttribute('aria-label')).toContain('Stock Item 1');
    expect(stage1Container.querySelectorAll('li.row')).toHaveLength(3);
    const showAllBtn = stage1Container.querySelector(
      '[data-testid="merchant-show-all-stock"]',
    ) as HTMLButtonElement | null;
    expect(showAllBtn?.textContent).toBe('Show all stock (6)');

    showAllBtn?.click();
    expect(refreshed).toBe(1);
    const expandedContainer = document.createElement('div');
    expandedContainer.append(...buildMerchant(makeCtx({ onboardingStage: 1 })));
    expect(expandedContainer.querySelectorAll('li.row')).toHaveLength(6);
    expect(expandedContainer.querySelector('[data-testid="merchant-show-all-stock"]')).toBeNull();

    const stage3Empty = document.createElement('div');
    stage3Empty.append(...buildMerchant(makeCtx({ onboardingStage: 3, items: [] })));
    expect(stage3Empty.textContent).not.toContain('SELL FROM BAG');
    const stage3WithBag = document.createElement('div');
    stage3WithBag.append(
      ...buildMerchant(makeCtx({ onboardingStage: 3, items: [makeItem(99, 'Scrap Rod')] })),
    );
    expect(stage3WithBag.textContent).toContain('SELL FROM BAG');
  });

  test('buildGate hides Outpost II transit and Atlas hint at Stage 1, shows them at Stage 2+', () => {
    const intents = makeIntents();
    const ui = createUi(intents);
    const local = { frameId: null, gemId: null, dubId: null };
    const baseGate = {
      zones: [
        {
          id: 'corroded_noir' as const,
          label: 'CORRODED NOIR',
          status: 'uncleared' as const,
          floors: 3,
          unlocked: true,
          nextFloor: 1,
        },
      ],
      outpost2Open: false,
      outpost2Reason: 'zones' as const,
      suggestedZoneId: 'corroded_noir' as const,
    };

    const s1 = document.createElement('div');
    s1.append(
      ...buildGate({
        ui,
        intents,
        local,
        refresh: () => {},
        s: makeHudState({
          training: 0,
          onboardingStage: 1,
          sector1Gate: {
            ...baseGate,
            zones: [
              ...baseGate.zones,
              {
                status: 'uncleared',
                floors: 3,
                nextFloor: 1,
                id: 'subdeck_media',
                label: 'SUBDECK',
                unlocked: false,
              },
            ],
          },
        }),
      }),
    );
    expect(s1.querySelector('[data-testid="gate-hub-transit"]')).toBeNull();
    expect(s1.textContent).not.toContain('Atlas');
    expect(s1.textContent).toContain('Enter CORRODED NOIR');
    expect(s1.textContent).not.toContain('SUBDECK');

    const s2 = document.createElement('div');
    s2.append(
      ...buildGate({
        ui,
        intents,
        local,
        refresh: () => {},
        s: makeHudState({ onboardingStage: 2, sector1Gate: baseGate }),
      }),
    );
    expect(s2.querySelector('[data-testid="gate-hub-transit"]')).not.toBeNull();
  });

  test('stashPanel hides Loadout Presets and Bulk-Scrap compactor at Stage <= 1', () => {
    const sim = makeSim('hub', 0);
    const panel = createStashPanel();
    const vm = buildStashPanelViewModel(sim);

    panel.update(Object.assign({}, vm, { onboardingStage: 1 as const }));
    const loadoutsEl = panel.el.querySelector('[data-testid="loadout-presets"]') as HTMLElement | null;
    const bulkScrapBtn = panel.el.querySelector('[data-testid="bulk-scrap-btn"]') as HTMLElement | null;
    const quickPrepBtn = panel.el.querySelector('[data-testid="quick-prep-btn"]') as HTMLElement | null;
    expect(loadoutsEl?.hidden).toBe(true);
    expect(bulkScrapBtn?.closest('.quick-prep-service')?.hasAttribute('hidden')).toBe(true);
    expect(quickPrepBtn?.closest('.quick-prep-service')?.hasAttribute('hidden')).toBe(false);

    panel.update(Object.assign({}, vm, { onboardingStage: 2 as const }));
    expect(loadoutsEl?.hidden).toBe(true);
    expect(bulkScrapBtn?.closest('.quick-prep-service')?.hasAttribute('hidden')).toBe(false);

    panel.update(Object.assign({}, vm, { onboardingStage: 3 as const }));
    expect(loadoutsEl?.hidden).toBe(false);
    expect(bulkScrapBtn?.closest('.quick-prep-service')?.hasAttribute('hidden')).toBe(false);
    panel.dispose();
  });

  test('hubBountyPanel hides Shift/Seed metadata line at Stage <= 1', () => {
    const sim = makeSim('hub', 0);
    const panel = createHubBountyPanel();
    const snap = buildHubBountiesSnapshot(sim);

    panel.update(
      Object.assign({}, snap.state, { onboardingStage: 1 as const }),
      snap.dossier,
      snap.wings,
      snap.outpost2,
      0,
    );
    const meta = panel.el.querySelector('[data-testid="hub-bounty-shift-meta"]') as HTMLElement | null;
    expect(meta?.hidden).toBe(true);

    panel.update(
      Object.assign({}, snap.state, { onboardingStage: 2 as const }),
      snap.dossier,
      snap.wings,
      snap.outpost2,
      0,
    );
    expect(meta?.hidden).toBe(false);
    panel.dispose();
  });
});

// Scenario: Prologue hides late-game HUD chrome
describe('Stage 0 Prologue & early HUD de-cluttering', () => {
  test('currencies widget hides at Stage 0, shows Scrip only at Stage 1 until Tape/Cipher earned, shows all at Stage 3', () => {
    const part = createCurrencies();
    const scripRow = part.el.querySelector('.cur-scrip') as HTMLElement;
    const tapeRow = part.el.querySelector('.cur-tape') as HTMLElement;
    const redRow = part.el.querySelector('.cur-redactions') as HTMLElement;

    part.update(
      makeHudState({ onboardingStage: 0, currencies: { scrip: 0, tape: 0, redactions: 0 }, friction: 0 }),
    );
    expect(part.el.hidden).toBe(true);

    part.update(
      makeHudState({ onboardingStage: 1, currencies: { scrip: 20, tape: 0, redactions: 0 }, friction: 0 }),
    );
    expect(part.el.hidden).toBe(false);
    expect(scripRow.hidden).toBe(false);
    expect(tapeRow.hidden).toBe(true);
    expect(redRow.hidden).toBe(true);

    part.update(
      makeHudState({ onboardingStage: 1, currencies: { scrip: 20, tape: 3, redactions: 0 }, friction: 0 }),
    );
    expect(tapeRow.hidden).toBe(false);
    expect(redRow.hidden).toBe(true);

    part.update(
      makeHudState({ onboardingStage: 2, currencies: { scrip: 20, tape: 0, redactions: 0 }, friction: 5 }),
    );
    expect(redRow.hidden).toBe(false);

    part.update(
      makeHudState({ onboardingStage: 3, currencies: { scrip: 0, tape: 0, redactions: 0 }, friction: 0 }),
    );
    expect(scripRow.hidden).toBe(false);
    expect(tapeRow.hidden).toBe(false);
    expect(redRow.hidden).toBe(false);
  });

  test('actionDock hides hotbar, K SKILLS, and empty Q STIM at Stage 0; dockMeters hides hairline at Stage 0 and quiet Stage 1', () => {
    const dock = createActionDock(makeIntents());
    const hotbar = dock.el.querySelector('.dock-hotbar') as HTMLElement;
    const stim = dock.el.querySelector('[data-testid="hud-stims"]') as HTMLElement;

    dock.update(makeHudState({ onboardingStage: 0, stims: 0, compliance: 0, friction: 0 }));
    expect(hotbar.hidden).toBe(true);
    expect(dock.skillsBtn.hidden).toBe(true);
    expect(stim.hidden).toBe(true);

    dock.update(makeHudState({ onboardingStage: 0, stims: 1 }));
    expect(stim.hidden).toBe(false);

    dock.update(makeHudState({ onboardingStage: 1, stims: 0 }));
    expect(hotbar.hidden).toBe(false);
    expect(dock.skillsBtn.hidden).toBe(false);
    expect(stim.hidden).toBe(false);

    dock.update(makeHudState({ onboardingStage: 2, stims: 0 }));
    expect(dock.skillsBtn.hidden).toBe(false);
    dock.dispose();

    const meters = createDockMeters();
    meters.update({ onboardingStage: 0, compliance: 10, friction: 10, decay: 0 });
    expect(meters.el.hidden).toBe(true);

    meters.update({ onboardingStage: 1, compliance: 0, friction: 0, decay: 0 });
    expect(meters.el.hidden).toBe(true);

    meters.update({ onboardingStage: 1, compliance: 5, friction: 0, decay: 0 });
    expect(meters.el.hidden).toBe(false);

    meters.update({ compliance: 0, friction: 0, decay: 0 });
    expect(meters.el.hidden).toBe(false);
  });

  test('hints shows only 4 core prologue hints at Stage 0 and all 10 at Stage 1+', () => {
    const hints = createHints();
    hints.update(makeHudState({ onboardingStage: 0 }));
    const visibleStage0 = [...hints.el.querySelectorAll('.hint')].filter((n) => !(n as HTMLElement).hidden);
    expect(visibleStage0).toHaveLength(4);

    hints.update(makeHudState({ onboardingStage: 1 }));
    const visibleStage1 = [...hints.el.querySelectorAll('.hint')].filter((n) => !(n as HTMLElement).hidden);
    expect(visibleStage1).toHaveLength(10);
  });

  test('minimap hides coordsEl and zoomControls at Stage 0, shows them at Stage 1+', () => {
    const mm = createMinimap();
    mm.update(makeHudState({ onboardingStage: 0 }));
    const coords = mm.el.querySelector('[data-testid="minimap-readout"]') as HTMLElement;
    const zoom = mm.el.querySelector('.minimap-zoom-controls') as HTMLElement;
    expect(coords.hidden).toBe(true);
    expect(zoom.hidden).toBe(true);

    mm.update(makeHudState({ onboardingStage: 1 }));
    expect(coords.hidden).toBe(false);
    expect(zoom.hidden).toBe(false);
    mm.dispose?.();
  });

  test('bagToolbar hides bulk-junk / salvaging controls before Map 1 clear (Stage <= 1) and unlocks at Stage 2+', () => {
    const intents = makeIntents();
    const ui = createUi(intents);
    const bag = document.createElement('div');
    let state: HudState = makeHudState({ onboardingStage: 0, items: [makeItem(1)] });
    const toolbar = createBagToolbar(
      ui,
      intents,
      bag,
      () => state,
      () => {},
    );

    toolbar.sync();
    const markBtn = toolbar.el.querySelector('[data-testid="mark-junk"]') as HTMLElement;
    const salvageBtn = toolbar.el.querySelector('[data-testid="bag-salvage-junk"]') as HTMLElement;
    expect(markBtn.parentElement?.hidden).toBe(true);
    expect(salvageBtn.hidden).toBe(true);

    state = makeHudState({ onboardingStage: 1, items: [makeItem(1), makeItem(2), makeItem(3)] });
    toolbar.sync();
    expect(markBtn.parentElement?.hidden).toBe(true);
    expect(salvageBtn.hidden).toBe(true);

    state = makeHudState({ onboardingStage: 2, items: [] });
    toolbar.sync();
    expect(markBtn.parentElement?.hidden).toBe(false);
    expect(salvageBtn.hidden).toBe(false);
  });
});
