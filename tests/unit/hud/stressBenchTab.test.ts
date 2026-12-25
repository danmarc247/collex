import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  buildMixedEnemyBatch,
  createFrameSampler,
  createStressBenchTabMount,
  DEFAULT_MAX_ENEMIES,
  DEFAULT_WAVE_INTERVAL_MS,
  MAX_ENEMY_CEILING,
  RING_BUFFER_SIZE,
  STRESS_ARCHETYPES,
  type StressBenchDeps,
} from '../../../src/game/hud/debug/stressBenchTab';
import { initialHudState } from '../../../src/game/hud/initialState';
import type { HudIntents, HudState, MinimapDot } from '../../../src/game/hud/state';
import type { Command } from '../../../src/sim/world/actions';

class StubClassList {
  private readonly set = new Set<string>();

  contains(cls: string): boolean {
    return this.set.has(cls);
  }

  add(...classes: string[]): void {
    for (const cls of classes) if (cls) this.set.add(cls);
  }

  remove(...classes: string[]): void {
    for (const cls of classes) this.set.delete(cls);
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
  id = '';
  value = '';
  type = '';
  hidden = false;
  disabled = false;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  classList = new StubClassList();
  style = {
    props: new Map<string, string>(),
    setProperty(k: string, v: string) {
      this.props.set(k, v);
    },
    getPropertyValue(k: string) {
      return this.props.get(k) ?? '';
    },
  };
  private _text = '';
  textWriteCount = 0;
  private readonly attrs = new Map<string, string>();
  private readonly listeners = new Map<string, Array<(e: Event) => void>>();

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(val: string) {
    this.textWriteCount++;
    this._text = val;
    for (const child of this.children) child.parentElement = null;
    this.children = [];
  }

  set className(val: string) {
    this.attrs.set('class', val);
    this.classList = new StubClassList();
    for (const cls of val.split(/\s+/).filter(Boolean)) this.classList.add(cls);
  }

  get className(): string {
    return this.classList.toString();
  }

  setAttribute(name: string, val: string): void {
    this.attrs.set(name, val);
    if (name === 'id') this.id = val;
    if (name === 'type') this.type = val;
    if (name === 'value') this.value = val;
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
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

  append(...nodes: (StubElement | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        this._text += node;
      } else {
        if (node.parentElement) node.remove();
        node.parentElement = this;
        this.children.push(node);
      }
    }
  }

  remove(): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
  }

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this._text = '';
    this.append(...nodes);
  }

  addEventListener(type: string, fn: (e: Event) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: (e: Event) => void): void {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(
      type,
      list.filter((entry) => entry !== fn),
    );
  }

  dispatchEvent(evt: Event): boolean {
    for (const fn of [...(this.listeners.get(evt.type) ?? [])]) fn(evt);
    if (evt.bubbles && this.parentElement) this.parentElement.dispatchEvent(evt);
    return !evt.defaultPrevented;
  }

  click(): void {
    if (this.disabled) return;
    this.dispatchEvent(new Event('click', { bubbles: true }));
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (node: StubElement): void => {
      for (const child of node.children) {
        if (matchesSelector(child, selector)) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

function matchesSelector(el: StubElement, selector: string): boolean {
  const attrMatch = selector.match(/^\[([a-zA-Z0-9_-]+)(?:=["']?([^"'\]]+)["']?)?\]$/);
  if (attrMatch) {
    const [, name, expected] = attrMatch;
    if (!name) return false;
    const actual = el.getAttribute(name);
    if (expected === undefined) return actual !== null;
    return actual === expected;
  }
  if (selector.startsWith('.')) return el.classList.contains(selector.slice(1));
  return el.tagName === selector.toUpperCase();
}

function installDomEnv() {
  const body = new StubElement('body');
  const hud = new StubElement('div');
  hud.className = 'hud';
  body.append(hud);
  const doc = {
    body,
    createElement: (tag: string) => new StubElement(tag),
    querySelector: (sel: string) => body.querySelector(sel),
    querySelectorAll: (sel: string) => body.querySelectorAll(sel),
  };
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', new EventTarget());
  return { body, hud, doc };
}

function createFakeClock() {
  let time = 1000;
  let nextId = 1;
  const scheduled = new Map<number, FrameRequestCallback>();
  const cancelled: number[] = [];

  const requestFrame = (cb: FrameRequestCallback): number => {
    const id = nextId++;
    scheduled.set(id, cb);
    return id;
  };
  const cancelFrame = (id: number): void => {
    scheduled.delete(id);
    cancelled.push(id);
  };
  const stepFrame = (dtMs: number): void => {
    time += dtMs;
    const entries = [...scheduled.entries()];
    scheduled.clear();
    for (const [, cb] of entries) cb(time);
  };
  const stepFrames = (count: number, dtMs: number): void => {
    for (let i = 0; i < count; i++) stepFrame(dtMs);
  };

  return {
    now: () => time,
    requestFrame,
    cancelFrame,
    stepFrame,
    stepFrames,
    pendingCount: () => scheduled.size,
    cancelled,
  };
}

function createStubIntents() {
  const commands: Command[] = [];
  const command = vi.fn((cmd: Command) => {
    commands.push(cmd);
  });
  const uiSound = vi.fn();
  const intents: HudIntents = {
    command,
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound,
  };
  return { intents, commands, command, uiSound };
}

function makeHudState(patch: Partial<HudState> = {}): HudState {
  return {
    ...initialHudState(),
    flow: 'playing',
    scene: 'reference',
    ...patch,
  };
}

function makeEnemyDots(count: number): MinimapDot[] {
  return Array.from({ length: count }, (_, i) => ({
    x: i,
    z: 0,
    kind: i % 5 === 0 ? 'elite' : 'enemy',
  }));
}

describe('Stress Benchmark Room (stressBenchTab.ts)', () => {
  let hud: StubElement;

  beforeEach(() => {
    ({ hud } = installDomEnv());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('createFrameSampler (fixed Float64Array circular ring buffer)', () => {
    test('computes rolling 60-frame FPS, P95, worst, and 1s window with zero ring mutation', () => {
      const sampler = createFrameSampler(RING_BUFFER_SIZE);
      const out = {
        liveFps: 0,
        p95Ms: 0,
        worstMs: 0,
        fps1s: 0,
        p95_1s: 0,
        window1sMs: 0,
        samples: 0,
      };

      // Push 120 frames: 114 at 16ms, 5 at 17ms, 1 spike at 28ms
      for (let i = 0; i < 114; i++) sampler.push(16);
      for (let i = 0; i < 5; i++) sampler.push(17);
      sampler.push(28);

      sampler.computeInto(out);
      expect(out.samples).toBe(120);
      expect(out.worstMs).toBe(28);
      // 114 of 120 are 16ms, index 113 (95th percentile of 120) is 16ms; wait: ceil(120*0.95)-1 = 113 -> 16ms!
      // Let's push 6 frames at 17ms + 1 spike so 95th percentile hits 17ms cleanly:
      sampler.push(20);
      sampler.computeInto(out);
      expect(out.samples).toBe(120);
      expect(out.worstMs).toBe(28);
      expect(out.p95Ms).toBe(17);
      expect(out.liveFps).toBeGreaterThan(58);
      expect(out.window1sMs).toBeGreaterThanOrEqual(1000);

      // Wrap around completely with 120 frames at 25ms -> old 16ms/28ms samples evicted
      for (let i = 0; i < 120; i++) sampler.push(25);
      sampler.computeInto(out);
      expect(out.samples).toBe(120);
      expect(out.liveFps).toBeCloseTo(40, 1);
      expect(out.p95Ms).toBe(25);
      expect(out.worstMs).toBe(25);
      expect(out.fps1s).toBeCloseTo(40, 1);
      expect(out.p95_1s).toBe(25);

      // Reset clears all samples
      sampler.reset();
      sampler.computeInto(out);
      expect(out.samples).toBe(0);
      expect(out.liveFps).toBe(0);
      expect(out.p95Ms).toBe(0);
      expect(out.worstMs).toBe(0);
    });
  });

  describe('buildMixedEnemyBatch', () => {
    test('generates +10 mixed wave covering all 5 archetypes with 20% elites and rotating elite kind', () => {
      const wave1 = buildMixedEnemyBatch(10, 1);
      const total1 = wave1.reduce((acc, e) => acc + e.count, 0);
      const elite1 = wave1.filter((e) => e.elite).reduce((acc, e) => acc + e.count, 0);
      const kinds1 = new Set(wave1.map((e) => e.kind));

      expect(total1).toBe(10);
      expect(elite1).toBe(2);
      expect(kinds1).toEqual(new Set(STRESS_ARCHETYPES));

      const wave2 = buildMixedEnemyBatch(10, 2);
      const eliteKind1 = wave1.find((e) => e.elite)?.kind;
      const eliteKind2 = wave2.find((e) => e.elite)?.kind;
      expect(eliteKind1).not.toBe(eliteKind2);
    });

    test('generates +20 burst covering all 5 archetypes with 20% elites and handles small remainders', () => {
      const burst = buildMixedEnemyBatch(20, 1);
      expect(burst.reduce((acc, e) => acc + e.count, 0)).toBe(20);
      expect(burst.filter((e) => e.elite).reduce((acc, e) => acc + e.count, 0)).toBe(4);
      expect(new Set(burst.map((e) => e.kind))).toEqual(new Set(STRESS_ARCHETYPES));

      const partial = buildMixedEnemyBatch(5, 3);
      expect(partial.reduce((acc, e) => acc + e.count, 0)).toBe(5);
      expect(partial.filter((e) => e.elite).reduce((acc, e) => acc + e.count, 0)).toBe(1);
    });
  });

  describe('Tab lifecycle, progressive wave spawning & controls', () => {
    function mountBench(overrides: Partial<StressBenchDeps> = {}) {
      const clock = createFakeClock();
      const { intents, commands, uiSound } = createStubIntents();
      const log = vi.fn();
      const navigated: string[] = [];
      let closedCount = 0;

      const mount = createStressBenchTabMount({
        now: clock.now,
        requestFrame: clock.requestFrame,
        cancelFrame: clock.cancelFrame,
        getSearch: () => '',
        navigate: (url) => navigated.push(url),
        readRenderStats: () => null,
        onCloseOverlay: () => {
          closedCount++;
        },
        ...overrides,
      });

      const tab = mount({ intents, log });
      const el = tab.el as unknown as StubElement;
      return {
        tab,
        el,
        clock,
        intents,
        commands,
        uiSound,
        log,
        navigated,
        getClosedCount: () => closedCount,
      };
    }

    test('START RAMP enables god_mode, spawns progressive +10 mixed waves every 3000ms, and logs completed waves', () => {
      const { tab, el, clock, commands } = mountBench();
      expect(DEFAULT_WAVE_INTERVAL_MS).toBe(3000);
      expect(DEFAULT_MAX_ENEMIES).toBe(200);
      expect(MAX_ENEMY_CEILING).toBe(400);

      const toggleBtn = el.querySelector('[data-testid="stress-toggle-ramp"]');
      expect(toggleBtn?.textContent).toContain('START');

      // Start ramp -> activates god_mode and immediately spawns Wave 1 (+10)
      toggleBtn?.click();
      expect(commands[0]).toEqual({ type: 'god_mode', on: true });

      const wave1Spawns = commands.slice(1).filter((c) => c.type === 'spawn_enemy');
      expect(wave1Spawns.reduce((s, c) => s + (c.count ?? 0), 0)).toBe(10);
      expect(wave1Spawns.filter((c) => c.elite).reduce((s, c) => s + (c.count ?? 0), 0)).toBe(2);
      expect(new Set(wave1Spawns.map((c) => c.kind))).toEqual(new Set(STRESS_ARCHETYPES));
      expect(clock.pendingCount()).toBe(1);

      // Floating corner HUD card is visible in .hud
      const floatCard = hud.querySelector('[data-testid="stress-floating-card"]');
      expect(floatCard).not.toBeNull();
      expect(floatCard?.hidden).toBe(false);

      // Pump 188 frames at 16ms (~3008ms) -> Wave 1 logs, Wave 2 spawns (+10 -> 20 total)
      clock.stepFrames(188, 16);

      const allSpawns = commands.filter((c) => c.type === 'spawn_enemy');
      expect(allSpawns.reduce((s, c) => s + (c.count ?? 0), 0)).toBe(20);

      const logRows = el.querySelectorAll('[data-testid="stress-wave-row"]');
      expect(logRows).toHaveLength(1);
      expect(logRows[0]?.textContent).toContain('1');
      expect(logRows[0]?.textContent).toContain('10');
      expect(logRows[0]?.textContent).toContain('60 FPS OK');

      tab.dispose?.();
    });

    test('tracks sustained 60 FPS Peak Ceiling: rises while dt <= 17ms and stops rising when frames drop to 25ms', () => {
      const { tab, el, clock } = mountBench();
      tab.update?.(makeHudState({ dots: [] }));

      // Start ramp -> Wave 1 spawns (10 enemies)
      el.querySelector('[data-testid="stress-toggle-ramp"]')?.click();
      tab.update?.(makeHudState({ dots: makeEnemyDots(10) }));

      // Sustain 16.5ms frames for > 1s (70 frames = 1155ms)
      clock.stepFrames(70, 16.5);
      expect(el.querySelector('[data-testid="stress-peak"]')?.textContent).toContain('10');

      // Advance rest of Wave 1 window (~1900ms -> 116 frames at 16.5ms = 1914ms) -> Wave 2 spawns (20 enemies)
      clock.stepFrames(116, 16.5);
      tab.update?.(makeHudState({ dots: makeEnemyDots(20) }));

      // Sustain 17ms frames for > 1s (65 frames = 1105ms; 1000/17 = 58.82 FPS >= 58, P95 = 17 <= 17.5)
      clock.stepFrames(65, 17);
      expect(el.querySelector('[data-testid="stress-peak"]')?.textContent).toContain('20');

      // Finish Wave 2 window (120 frames at 17ms = 2040ms) -> Wave 3 spawns (30 enemies)
      clock.stepFrames(120, 17);
      tab.update?.(makeHudState({ dots: makeEnemyDots(30) }));

      // Now frame times drop to 25ms (40 FPS < 58, P95 = 25ms > 17.5ms) for > 3 seconds (130 frames = 3250ms)
      clock.stepFrames(130, 25);

      // Peak 60 FPS ceiling MUST NOT rise to 30; stays locked at 20!
      expect(el.querySelector('[data-testid="stress-peak"]')?.textContent).toContain('20');
      expect(el.querySelector('[data-testid="stress-peak"]')?.textContent).not.toContain('30');

      // Wave 3 log row should record DROPPED status
      const rows = el.querySelectorAll('[data-testid="stress-wave-row"]');
      expect(rows.length).toBeGreaterThanOrEqual(3);
      expect(rows[2]?.textContent).toContain('DROPPED');

      tab.dispose?.();
    });

    test('supports PAUSE/RESUME, +20 BURST, RESET, and configurable ceiling', () => {
      const { tab, el, clock, commands } = mountBench();

      // Configure ceiling to 50 and interval to 2000ms
      const ceilingSel = el.querySelector('[data-testid="stress-ceiling"]');
      if (ceilingSel) {
        ceilingSel.value = '50';
        ceilingSel.dispatchEvent(new Event('change'));
      }
      const intervalSel = el.querySelector('[data-testid="stress-interval"]');
      if (intervalSel) {
        intervalSel.value = '2000';
        intervalSel.dispatchEvent(new Event('change'));
      }

      // Start ramp -> Wave 1 (+10)
      const toggleBtn = el.querySelector('[data-testid="stress-toggle-ramp"]');
      toggleBtn?.click();
      expect(commands.filter((c) => c.type === 'spawn_enemy').reduce((s, c) => s + (c.count ?? 0), 0)).toBe(
        10,
      );

      // Pause ramp -> advancing 5 seconds spawns zero additional waves
      toggleBtn?.click();
      expect(toggleBtn?.textContent).toContain('RESUME');
      clock.stepFrames(300, 16.6);
      expect(commands.filter((c) => c.type === 'spawn_enemy').reduce((s, c) => s + (c.count ?? 0), 0)).toBe(
        10,
      );

      // +20 BURST immediately drops +20 mixed enemies (total 30)
      el.querySelector('[data-testid="stress-burst-btn"]')?.click();
      const afterBurst = commands
        .filter((c) => c.type === 'spawn_enemy')
        .reduce((s, c) => s + (c.count ?? 0), 0);
      expect(afterBurst).toBe(30);

      // Resume ramp -> advances across 2s waves until hitting configured ceiling of 50 (two more +10 waves)
      toggleBtn?.click();
      clock.stepFrames(400, 16); // ~6400ms (> 3 wave intervals)
      const atCeiling = commands
        .filter((c) => c.type === 'spawn_enemy')
        .reduce((s, c) => s + (c.count ?? 0), 0);
      expect(atCeiling).toBe(50);

      // RESET stops ramp, clears enemies, resets stats & peak ceiling, hides floating card
      el.querySelector('[data-testid="stress-reset-btn"]')?.click();
      expect(commands.some((c) => c.type === 'clear_enemies')).toBe(true);
      expect(clock.pendingCount()).toBe(0);
      expect(el.querySelector('[data-testid="stress-peak"]')?.textContent).toContain('0');
      expect(el.querySelectorAll('[data-testid="stress-wave-row"]')).toHaveLength(0);
      expect(hud.querySelector('[data-testid="stress-floating-card"]')?.hidden).toBe(true);

      tab.dispose?.();
    });

    test('ENTER BENCHMARK ROOM navigates when in hub, or starts immediately in combat/reference zone', () => {
      // Case 1: Hub -> navigates to /?scene=reference&stressBench=1 (preserving forceWebGL=1)
      const hubCase = mountBench({ getSearch: () => '?forceWebGL=1' });
      hubCase.tab.update?.(makeHudState({ scene: 'hub', flow: 'playing' }));
      hubCase.el.querySelector('[data-testid="stress-enter-room"]')?.click();
      expect(hubCase.navigated).toEqual(['/?scene=reference&stressBench=1&forceWebGL=1']);
      hubCase.tab.dispose?.();

      // Case 2: Already in reference/combat zone -> starts immediately without reload
      const refCase = mountBench();
      refCase.tab.update?.(makeHudState({ scene: 'tenement', flow: 'playing' }));
      refCase.el.querySelector('[data-testid="stress-enter-room"]')?.click();
      expect(refCase.navigated).toEqual([]);
      expect(refCase.commands[0]).toEqual({ type: 'god_mode', on: true });
      expect(refCase.clock.pendingCount()).toBe(1);
      refCase.tab.dispose?.();

      // Case 3: Auto-starts when ?stressBench=1 is present
      const autoCase = mountBench({ getSearch: () => '?scene=reference&stressBench=1' });
      expect(autoCase.commands[0]).toEqual({ type: 'god_mode', on: true });
      expect(autoCase.clock.pendingCount()).toBe(1);
      autoCase.tab.dispose?.();
    });

    test('CLOSE OVERLAY closes debug dialog while keeping floating corner card active, and throttles DOM updates to 4 Hz', () => {
      const { tab, el, clock, getClosedCount } = mountBench({
        readRenderStats: () => ({ drawCalls: 142, triangles: 84500, enemies: 10 }),
      });

      el.querySelector('[data-testid="stress-toggle-ramp"]')?.click();
      expect(el.getAttribute('data-bench-running')).toBe('true');

      // Render stats shown when available
      expect(el.querySelector('[data-testid="stress-render"]')?.hidden).toBe(false);
      expect(el.querySelector('[data-testid="stress-render"]')?.textContent).toContain('142');

      // Close overlay keeps ramp + floating card running
      let bubbleCaught = false;
      el.addEventListener('collex:debug-close', () => {
        bubbleCaught = true;
      });
      el.querySelector('[data-testid="stress-close-overlay"]')?.click();
      expect(bubbleCaught).toBe(true);
      expect(getClosedCount()).toBe(1);
      expect(clock.pendingCount()).toBe(1);
      expect(hud.querySelector('[data-testid="stress-floating-card"]')?.hidden).toBe(false);

      // Verify 4 Hz DOM throttle: push 10 frames (160ms < 250ms) -> zero extra writes to fps node
      const fpsNode = el.querySelector('[data-testid="stress-fps"]') as StubElement;
      const writesBefore = fpsNode.textWriteCount;
      clock.stepFrames(10, 16); // 160ms
      expect(fpsNode.textWriteCount).toBe(writesBefore);

      // Step 10 more frames (total 320ms >= 250ms) -> flushes once
      clock.stepFrames(10, 16);
      expect(fpsNode.textWriteCount).toBe(writesBefore + 1);

      tab.dispose?.();
    });

    test('gracefully omits draw calls / triangles when unavailable and dispose() is idempotent', () => {
      const { tab, el, clock } = mountBench({ readRenderStats: () => null });
      expect(el.querySelector('[data-testid="stress-render"]')?.hidden).toBe(true);

      el.querySelector('[data-testid="stress-toggle-ramp"]')?.click();
      expect(hud.querySelector('[data-testid="stress-floating-card"]')).not.toBeNull();
      expect(clock.pendingCount()).toBe(1);

      // First dispose cleans up rAF and removes floating card completely
      tab.dispose?.();
      expect(clock.pendingCount()).toBe(0);
      expect(clock.cancelled.length).toBe(1);
      expect(hud.querySelector('[data-testid="stress-floating-card"]')).toBeNull();
      expect(el.getAttribute('data-bench-running')).toBe('false');

      // Second dispose is a safe no-op (idempotent)
      expect(() => tab.dispose?.()).not.toThrow();
      expect(clock.cancelled.length).toBe(1);
    });

    test('floating corner card controls operate PAUSE/RESUME, +20, RESET and forward live debugAction bindings', () => {
      const clock = createFakeClock();
      const debugCalls: unknown[] = [];
      let godState = false;
      const { intents, commands } = createStubIntents();
      intents.debugAction = vi.fn((action) => {
        debugCalls.push(action);
        if (action.type === 'toggle_god') {
          godState = !godState;
          return godState ? 'God Mode ENABLED' : 'God Mode DISABLED';
        }
        return 'ok';
      });
      const tab = createStressBenchTabMount({
        now: clock.now,
        requestFrame: clock.requestFrame,
        cancelFrame: clock.cancelFrame,
        getSearch: () => '',
        readRenderStats: () => null,
      })({ intents, log: vi.fn() });
      const el = tab.el as unknown as StubElement;

      // Start ramp via tab -> enables god mode in both command and debugAction
      el.querySelector('[data-testid="stress-toggle-ramp"]')?.click();
      expect(godState).toBe(true);
      expect(commands[0]).toEqual({ type: 'god_mode', on: true });

      const floatCard = hud.querySelector('[data-testid="stress-floating-card"]') as StubElement;
      const [fToggle, fBurst, fReset] = floatCard.querySelectorAll('button');
      expect(fToggle?.textContent).toBe('PAUSE');

      // Pause via floating card button
      fToggle?.click();
      expect(fToggle?.textContent).toBe('RESUME');

      // +20 burst via floating card button (dispatches once through debugAction, never double-spawning via command)
      fBurst?.click();
      const totalSpawned = (debugCalls as Array<{ type: string; count?: number }>)
        .filter((c) => c.type === 'spawn_enemy')
        .reduce((sum, c) => sum + (c.count ?? 0), 0);
      expect(totalSpawned).toBe(30);
      expect(commands.filter((c) => c.type === 'spawn_enemy')).toHaveLength(0);

      // enemyBars fallback updates alive count cleanly
      tab.update?.(
        makeHudState({
          dots: [],
          enemyBars: Array.from({ length: 12 }, (_, id) => ({
            id,
            x: 0,
            y: 0,
            pct: 1,
            elite: false,
            name: 'Target',
          })),
        }),
      );
      clock.stepFrames(20, 16);
      expect(el.querySelector('[data-testid="stress-enemies"]')?.textContent).toBe('12 / 30');

      // Reset via floating card button
      fReset?.click();
      expect(floatCard.hidden).toBe(true);
      expect(debugCalls.some((a) => (a as { type: string }).type === 'clear_enemies')).toBe(true);
      tab.dispose?.();
    });

    test('debug.css maintains >= 12px typography floor for all stress bench rules', () => {
      const css = readFileSync(resolve(process.cwd(), 'src/game/hud/debug/debug.css'), 'utf8');
      for (const match of css.matchAll(/font-size\s*:\s*([^;{}]+);/gi)) {
        for (const pxMatch of (match[1] ?? '').matchAll(/(\d+(?:\.\d+)?)px\b/g)) {
          expect(Number(pxMatch[1])).toBeGreaterThanOrEqual(12);
        }
      }
    });
  });
});
