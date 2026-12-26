import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createActionDock } from '../../../src/game/hud/actionDock';
import { createCurrencies, createPlace, createStreak } from '../../../src/game/hud/currencies';
import { createDockMeters } from '../../../src/game/hud/dockMeters';
import { createEnemyBars, type EnemyBarView } from '../../../src/game/hud/floats';
import { createHubNameplates } from '../../../src/game/hud/hubLabels';
import { initialHudState } from '../../../src/game/hud/initialState';
import { createPrompt } from '../../../src/game/hud/prompt';
import type { HudIntents, HudState } from '../../../src/game/hud/state';

interface DomMetrics {
  writes: number;
  reads: number;
  layoutReads: number;
  styleWrites: number;
  styleReads: number;
  transformWrites: number;
  dataCoordWrites: number;
  orderLog: string[];
  reset(): void;
}

function makeMetrics(): DomMetrics {
  const m: DomMetrics = {
    writes: 0,
    reads: 0,
    layoutReads: 0,
    styleWrites: 0,
    styleReads: 0,
    transformWrites: 0,
    dataCoordWrites: 0,
    orderLog: [],
    reset() {
      m.writes = m.reads = m.layoutReads = m.styleWrites = m.styleReads = 0;
      m.transformWrites = m.dataCoordWrites = 0;
      m.orderLog.length = 0;
    },
  };
  return m;
}

class TrackingClassList {
  private readonly set = new Set<string>();
  constructor(private readonly m: DomMetrics) {}
  add(...cls: string[]): void {
    this.m.writes++;
    for (const c of cls) if (c) this.set.add(c);
  }
  remove(...cls: string[]): void {
    this.m.writes++;
    for (const c of cls) this.set.delete(c);
  }
  contains(cls: string): boolean {
    this.m.reads++;
    return this.set.has(cls);
  }
  toggle(cls: string, force?: boolean): boolean {
    this.m.writes++;
    const on = force ?? !this.set.has(cls);
    if (on) this.set.add(cls);
    else this.set.delete(cls);
    return on;
  }
  toString(): string {
    return [...this.set].join(' ');
  }
}

class TrackingEl {
  tagName: string;
  classList: TrackingClassList;
  children: TrackingEl[] = [];
  parentNode: TrackingEl | null = null;
  namespaceURI = 'http://www.w3.org/1999/xhtml';
  private _hidden = false;
  private _text = '';
  private _rect = { left: 0, top: 0, right: 1280, bottom: 720, width: 1280, height: 720 };
  private readonly attrs = new Map<string, string>();
  private readonly styles = new Map<string, string>();

  style: {
    getPropertyValue: (k: string) => string;
    setProperty: (k: string, v: string) => void;
    removeProperty: (k: string) => void;
  };

  constructor(
    tag: string,
    private readonly m: DomMetrics,
  ) {
    this.tagName = tag.toUpperCase();
    this.classList = new TrackingClassList(m);
    this.style = {
      getPropertyValue: (k: string) => {
        this.m.reads++;
        this.m.styleReads++;
        return this.styles.get(k) ?? '';
      },
      setProperty: (k: string, v: string) => {
        this.m.writes++;
        this.m.styleWrites++;
        if (k === 'transform') this.m.transformWrites++;
        this.m.orderLog.push(`write:style:${k}`);
        this.styles.set(k, v);
      },
      removeProperty: (k: string) => {
        this.m.writes++;
        this.m.styleWrites++;
        this.styles.delete(k);
      },
    };
  }

  setRect(rect: { left: number; top: number; right: number; bottom: number; width: number; height: number }) {
    this._rect = rect;
  }
  get hidden() {
    return this._hidden;
  }
  set hidden(v: boolean) {
    this.m.writes++;
    this.m.orderLog.push('write:hidden');
    this._hidden = Boolean(v);
  }
  private readLayout(tag: string, value: number): number {
    this.m.reads++;
    this.m.layoutReads++;
    this.m.orderLog.push(tag);
    return value;
  }
  get clientWidth() {
    return this.readLayout('read:clientWidth', this._rect.width);
  }
  get offsetWidth() {
    return this.readLayout('read:offsetWidth', 110);
  }
  get offsetHeight() {
    return this.readLayout('read:offsetHeight', 24);
  }
  getBoundingClientRect() {
    this.readLayout('read:rect', 0);
    return { ...this._rect };
  }
  get textContent(): string {
    this.m.reads++;
    return this.children.length === 0
      ? this._text
      : this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v: string) {
    this.m.writes++;
    this.m.orderLog.push('write:text');
    this.children = [];
    this._text = String(v ?? '');
  }
  get className(): string {
    return this.classList.toString();
  }
  set className(v: string) {
    this.m.writes++;
    this.attrs.set('class', v);
    this.classList = new TrackingClassList(this.m);
    for (const cls of v.split(/\s+/).filter(Boolean)) this.classList.toggle(cls, true);
  }
  setAttribute(name: string, value: string): void {
    this.m.writes++;
    if (name === 'data-x' || name === 'data-y') this.m.dataCoordWrites++;
    this.m.orderLog.push(`write:attr:${name}`);
    this.attrs.set(name, String(value));
    if (name === 'hidden') this._hidden = true;
    if (name === 'class') this.className = String(value);
  }
  getAttribute(name: string): string | null {
    this.m.reads++;
    return this.attrs.get(name) ?? null;
  }
  hasAttribute(name: string): boolean {
    this.m.reads++;
    return this.attrs.has(name);
  }
  removeAttribute(name: string): void {
    this.m.writes++;
    this.attrs.delete(name);
    if (name === 'hidden') this._hidden = false;
  }
  append(...nodes: Array<TrackingEl | string>): void {
    for (const n of nodes) {
      if (typeof n === 'string') this._text += n;
      else {
        n.parentNode = this;
        this.children.push(n);
      }
    }
  }
  remove(): void {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }
  contains(target: unknown): boolean {
    return target === this || this.children.some((c) => c.contains(target));
  }
  addEventListener(): void {}
  removeEventListener(): void {}
  querySelectorAll(sel: string): TrackingEl[] {
    const out: TrackingEl[] = [];
    const visit = (node: TrackingEl): void => {
      for (const c of node.children) {
        if (sel.startsWith('.')) {
          if (c.classList.toString().split(' ').includes(sel.slice(1))) out.push(c);
        } else if (sel.startsWith('[data-testid=')) {
          const val = sel.slice('[data-testid='.length, -1).replaceAll('"', '').replaceAll("'", '');
          if (c.attrs.get('data-testid') === val) out.push(c);
        }
        visit(c);
      }
    };
    visit(this);
    return out;
  }
  querySelector(sel: string): TrackingEl | null {
    return this.querySelectorAll(sel)[0] ?? null;
  }
  peekStyle(prop: string): string {
    return this.styles.get(prop) ?? '';
  }
  peekAttr(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
}

function installTrackingDom(search = '?test=1') {
  const metrics = makeMetrics();
  vi.stubGlobal('document', {
    head: new TrackingEl('head', metrics),
    body: new TrackingEl('body', metrics),
    documentElement: new TrackingEl('html', metrics),
    activeElement: null as unknown,
    createElement: (tag: string) => new TrackingEl(tag, metrics),
    createElementNS: (ns: string, tag: string) => {
      const el = new TrackingEl(tag, metrics);
      el.namespaceURI = ns;
      return el;
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('window', {
    innerWidth: 1280,
    innerHeight: 720,
    location: { search },
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  return { metrics };
}

function makeIntents(): HudIntents {
  return {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    settings: vi.fn(),
    toggleInventory: vi.fn(),
    uiSound: vi.fn(),
    activateSkill: vi.fn(),
  };
}

function makeState(overrides: Partial<HudState> = {}): HudState {
  return {
    ...initialHudState(),
    flow: 'playing',
    scene: 'hub',
    place: 'OUTPOST-04 // SUB-DECK ROTUNDA',
    depth: 0,
    hp: 100,
    hpMax: 100,
    energy: 80,
    energyMax: 100,
    compliance: 40,
    friction: 15,
    stims: 2,
    currencies: { scrip: 120, tape: 4, redactions: 1 },
    onboardingStage: 3,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('hubLabels forced-layout elimination & GPU transform caching', () => {
  test('uses translate3d(...,0), reads panel rects before writes, and skips DOM mutations on unchanged frames', () => {
    const { metrics } = installTrackingDom();
    const topPanel = new TrackingEl('div', metrics);
    topPanel.setRect({ left: 0, top: 0, right: 240, bottom: 80, width: 240, height: 80 });
    const dock = new TrackingEl('div', metrics);
    dock.setRect({ left: 320, top: 640, right: 960, bottom: 720, width: 640, height: 80 });

    const plates = createHubNameplates([topPanel as unknown as HTMLElement], dock as unknown as HTMLElement);
    metrics.reset();

    const state = makeState({
      hubLabels: [
        { kind: 'supervisor', name: 'Vesper Kroll', speaker: true, x: 420, y: 260, footY: 310 },
        { kind: 'merchant', name: 'QUARTERMASTER-09', x: 640, y: 280 },
        { kind: 'gate', name: 'TRANSIT GATE', x: 860, y: 300 },
      ],
    });
    plates.update(state);

    const firstWriteIdx = metrics.orderLog.findIndex((entry) => entry.startsWith('write:'));
    const rectReads = metrics.orderLog
      .map((entry, idx) => (entry === 'read:rect' || entry === 'read:clientWidth' ? idx : -1))
      .filter((idx) => idx >= 0);
    expect(rectReads.length).toBeGreaterThan(0);
    expect(firstWriteIdx).toBeGreaterThan(-1);
    for (const idx of rectReads) expect(idx).toBeLessThan(firstWriteIdx);

    const nodes = (plates.el as unknown as TrackingEl).querySelectorAll('[data-testid=hub-nameplate]');
    expect(nodes).toHaveLength(3);
    for (const node of nodes) {
      expect(node.peekStyle('transform')).toMatch(/^translate3d\(-?\d+px,-?\d+px,0\)$/);
    }
    expect(metrics.styleReads).toBe(0);
    expect(metrics.transformWrites).toBe(3);

    // Consecutive identical frames execute ZERO layout reads, style reads, or DOM writes.
    metrics.reset();
    for (let f = 0; f < 5; f++) plates.update(state);
    expect(metrics.layoutReads).toBe(0);
    expect(metrics.styleReads).toBe(0);
    expect(metrics.transformWrites).toBe(0);
    expect(metrics.writes).toBe(0);

    // Moving only one plate writes ONLY that plate's translate3d with 0 layout/style reads.
    metrics.reset();
    plates.update(
      makeState({
        hubLabels: [
          { kind: 'supervisor', name: 'Vesper Kroll', speaker: true, x: 455, y: 260, footY: 310 },
          { kind: 'merchant', name: 'QUARTERMASTER-09', x: 640, y: 280 },
          { kind: 'gate', name: 'TRANSIT GATE', x: 860, y: 300 },
        ],
      }),
    );
    expect(metrics.layoutReads).toBe(0);
    expect(metrics.styleReads).toBe(0);
    expect(metrics.transformWrites).toBe(1);
    expect(metrics.writes).toBe(1);

    // Leaving hub hides pooled plates once, then skips all DOM work on subsequent empty frames.
    plates.update(makeState({ hubLabels: [] }));
    for (const node of nodes) expect(node.hidden).toBe(true);
    metrics.reset();
    for (let f = 0; f < 3; f++) plates.update(makeState({ hubLabels: [] }));
    expect(metrics.writes).toBe(0);
    expect(metrics.layoutReads).toBe(0);
    plates.dispose();
  });

  test('hubLabels.css promotes .hub-nameplate with will-change and layout/style containment', () => {
    const css = readFileSync('src/game/hud/hubLabels.css', 'utf8');
    expect(css).toMatch(/\.hub-nameplate\s*\{[^}]*will-change\s*:\s*transform\s*;/);
    expect(css).toMatch(/\.hub-nameplate\s*\{[^}]*contain\s*:\s*layout\s+style\s*;/);
  });
});

describe('HUD scalar dirty guards skip all redundant DOM work on idle frames', () => {
  test('createPlace, createCurrencies, and createStreak perform 0 DOM work on consecutive identical frames', () => {
    const { metrics } = installTrackingDom();
    const place = createPlace();
    const currencies = createCurrencies();
    const streak = createStreak();
    const state = makeState({ scene: 'tenement', place: 'CORRODED NOIR // SECTOR I', depth: 2, streak: 5 });

    place.update(state);
    currencies.update(state);
    streak.update(state);

    metrics.reset();
    for (let f = 0; f < 10; f++) {
      place.update(state);
      currencies.update(state);
      streak.update(state);
    }
    expect(metrics.writes).toBe(0);
    expect(metrics.reads).toBe(0);

    place.update({ ...state, place: 'WHITE ANNEX', scene: 'hub', depth: 3 });
    expect((place.el as unknown as TrackingEl).peekAttr('data-light-ground')).toBe('true');
    currencies.update({ ...state, onboardingStage: 0 });
    expect((currencies.el as unknown as TrackingEl).hidden).toBe(true);
    streak.update({ ...state, streak: 1 });
    expect((streak.el as unknown as TrackingEl).hidden).toBe(true);
    streak.dispose?.();
  });

  test('createPrompt performs 0 DOM work on consecutive identical frames', () => {
    const { metrics } = installTrackingDom();
    const prompt = createPrompt();
    const empty = makeState({ prompt: null });
    prompt.update(empty);
    metrics.reset();
    for (let f = 0; f < 5; f++) prompt.update(empty);
    expect(metrics.writes).toBe(0);
    expect(metrics.reads).toBe(0);

    const active = makeState({
      prompt: { station: 'merchant', text: 'F  QUARTERMASTER-09', shortcut: 'KeyB' },
    });
    prompt.update(active);
    expect((prompt.el as unknown as TrackingEl).hidden).toBe(false);
    metrics.reset();
    for (let f = 0; f < 5; f++) prompt.update(active);
    expect(metrics.writes).toBe(0);
    expect(metrics.reads).toBe(0);

    prompt.update({ ...active, conversation: { mustAnswer: true } as HudState['conversation'] });
    expect((prompt.el as unknown as TrackingEl).hidden).toBe(true);
  });

  test('createDockMeters performs 0 DOM work on consecutive identical frames', () => {
    const { metrics } = installTrackingDom();
    const meters = createDockMeters();
    const state = { onboardingStage: 3 as const, compliance: 42, friction: 18, decay: 0.1 };
    meters.update(state);
    metrics.reset();
    for (let f = 0; f < 10; f++) meters.update(state);
    expect(metrics.writes).toBe(0);
    expect(metrics.reads).toBe(0);

    meters.update({ ...state, compliance: 60 });
    expect(metrics.styleWrites).toBe(1);
  });

  test('createActionDock performs 0 DOM getters/setters on consecutive identical frames', () => {
    const { metrics } = installTrackingDom();
    const dock = createActionDock(makeIntents());
    const state = makeState({
      hp: 85,
      hpMax: 100,
      energy: 60,
      energyMax: 100,
      dodgeCooling: false,
      dodgeCooldownPct: 0,
      stims: 3,
      compliance: 30,
      friction: 20,
      onboardingStage: 3,
    });
    dock.update(state);
    metrics.reset();
    for (let f = 0; f < 10; f++) dock.update(state);
    expect(metrics.writes).toBe(0);
    expect(metrics.reads).toBe(0);

    dock.update({
      ...state,
      character: { level: 5, xp: 0, xpNext: 100, weaponClass: 'halberd', hasWeapon: true },
      hp: 50,
      stims: 1,
    });
    const root = dock.el as unknown as TrackingEl;
    expect(root.querySelector('[data-testid=dock-level]')?.peekAttr('data-level')).toBe('5');
    expect(root.querySelector('.dock-rail-hp')?.peekStyle('width')).toBe('50.0%');
    expect(root.querySelector('[data-testid=hud-stims]')?.textContent).toContain('1');
    dock.dispose();
  });
});

describe('enemy nameplate live-mode attribute & CSS optimizations', () => {
  test('skips data-x/data-y setAttribute calls in live browser mode while keeping them in test mode', () => {
    const mkEnemies = (dx: number, dy: number): EnemyBarView[] => [
      { id: 1, x: 200 + dx, y: 250 + dy, pct: 80, elite: false, name: 'DRONE', level: 10 },
      { id: 2, x: 360 + dx, y: 250 + dy, pct: 60, elite: true, name: 'WARDEN', level: 11 },
    ];

    const live = installTrackingDom('');
    const liveBars = createEnemyBars();
    liveBars.update(makeState({ enemyBars: mkEnemies(0, 0) }));
    live.metrics.reset();
    liveBars.update(makeState({ enemyBars: mkEnemies(15, 10) }));
    expect(live.metrics.dataCoordWrites).toBe(0);
    expect(live.metrics.transformWrites).toBe(2);

    const testEnv = installTrackingDom('?test=1');
    const testBars = createEnemyBars();
    testBars.update(makeState({ enemyBars: mkEnemies(0, 0) }));
    testEnv.metrics.reset();
    testBars.update(makeState({ enemyBars: mkEnemies(20, 12) }));
    expect(testEnv.metrics.dataCoordWrites).toBe(4);
    expect(testEnv.metrics.transformWrites).toBe(2);
  });

  test('enemyBars.css isolates .ebar with layout/style containment and avoids width transition on energy sub-bar', () => {
    const css = readFileSync('src/game/hud/styles/enemyBars.css', 'utf8');
    expect(css).toMatch(/\.ebar\s*\{[^}]*contain\s*:\s*layout\s+style\s*;/);
    expect(css).not.toMatch(/\.ebar-energy-fill\s*\{[^}]*transition\s*:\s*width/);
  });
});
