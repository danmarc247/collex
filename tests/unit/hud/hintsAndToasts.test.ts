import { afterEach, describe, expect, test, vi } from 'vitest';
import { mergeBindings } from '../../../src/engine/input';
import { createBarks } from '../../../src/game/hud/barks';
import { createHints, type HintsUpdateState } from '../../../src/game/hud/hints';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';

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
  classList = new StubClassList();
  textContent = '';
  hidden = false;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  private attrs = new Map<string, string>();

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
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
    this.attrs.set(name, value);
    if (name === 'hidden') this.hidden = true;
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
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this.textContent += n;
      } else {
        n.parentElement = this;
        this.children.push(n);
      }
    }
  }

  remove(): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
  }

  closest(selector: string): StubElement | null {
    const cls = selector.startsWith('.') ? selector.slice(1) : null;
    let cur: StubElement | null = this;
    while (cur) {
      if (cls ? cur.classList.contains(cls) : cur.tagName === selector.toUpperCase()) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }

  querySelector(selector: string): StubElement | null {
    const parts = selector.split(',').map((s) => s.trim());
    const visit = (node: StubElement): StubElement | null => {
      for (const child of node.children) {
        for (const part of parts) {
          if (part === '.dlg:not([hidden])' && child.classList.contains('dlg') && !child.hidden) {
            return child;
          }
          if (
            part === '.minimap.is-expanded' &&
            child.classList.contains('minimap') &&
            child.classList.contains('is-expanded')
          ) {
            return child;
          }
        }
        const nested = visit(child);
        if (nested) return nested;
      }
      return null;
    };
    return visit(this);
  }
}

function installStubDom(): void {
  vi.stubGlobal('document', {
    createElement: (tag: string) => new StubElement(tag),
  });
}

function makeHudState(overrides: Partial<HintsUpdateState> = {}): HintsUpdateState {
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
    currencies: { scrip: 0, tape: 0, redactions: 0 },
    kills: 0,
    items: [],
    equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
    sheet: {},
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
    settings: { ...DEFAULT_SETTINGS },
    fps: 0,
    ...overrides,
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('createHints onboarding auto-hide', () => {
  test('renders control hints initially and stays visible while player has not moved', () => {
    installStubDom();
    const hints = createHints();
    const el = hints.el as unknown as StubElement;

    expect(el.hidden).toBe(false);
    expect(hints.isVisible()).toBe(true);
    expect(hints.isDismissed()).toBe(false);
    expect(el.children).toHaveLength(10);

    hints.update(makeHudState({ me: { x: 0, z: 0, angle: 0 } }));
    hints.update(makeHudState({ me: { x: 0.01, z: 0.01, angle: 0.5 } }));

    expect(el.hidden).toBe(false);
    expect(hints.isVisible()).toBe(true);
    expect(hints.isDismissed()).toBe(false);
  });

  test('lists the default keys, and the keys of the player after rebinding', () => {
    installStubDom();
    const hints = createHints();
    const texts = () => (hints.el as unknown as StubElement).children.map((c) => c.textContent);
    hints.update(makeHudState());
    expect(texts()).toEqual([
      'LMB/U move / attack',
      'RMB/J or Shift+LMB stand and attack',
      'WASD move',
      'Space dodge',
      'F interact',
      'Q stim',
      'I inventory',
      'Z/X or MMB rotate',
      'Wheel zoom',
      'Esc pause',
    ]);
    const bindings = mergeBindings({
      up: ['ArrowUp'],
      attack: ['Mouse0', 'KeyU'],
      dodge: ['KeyV'],
      interact: ['KeyG'],
      standGround: ['ControlLeft'],
    });
    hints.update(makeHudState({ settings: { ...DEFAULT_SETTINGS, bindings } }));
    expect(texts()[0]).toBe('LMB move / attack');
    expect(texts().slice(1, 5)).toEqual([
      'RMB or Ctrl+LMB stand and attack',
      '↑ASD move',
      'V dodge',
      'G interact',
    ]);
  });

  test('auto-hides on position delta or explicit moved=true flag', () => {
    installStubDom();
    const hints = createHints();
    const el = hints.el as unknown as StubElement;

    hints.update(makeHudState({ me: { x: 1, z: 2, angle: 0 } }));
    expect(el.hidden).toBe(false);

    hints.update(makeHudState({ me: { x: 1.5, z: 2, angle: 0 } }));
    expect(el.hidden).toBe(true);
    expect(hints.isVisible()).toBe(false);
    expect(hints.isDismissed()).toBe(true);
    expect(el.getAttribute('data-dismissed')).toBe('true');

    // Explicit moved flag also hides after re-show.
    hints.show();
    expect(el.hidden).toBe(false);
    hints.update(makeHudState({ me: { x: 1.5, z: 2, angle: 0 }, moved: true }));
    expect(el.hidden).toBe(true);
    expect(hints.isDismissed()).toBe(true);
  });

  test('auto-hides when an overlay opens (station, conversation, pause, or DOM .hud overlay)', () => {
    installStubDom();

    const byStation = createHints();
    byStation.update(makeHudState());
    expect(byStation.isVisible()).toBe(true);
    byStation.update(makeHudState({ openStation: 'merchant' }));
    expect(byStation.isVisible()).toBe(false);
    byStation.update(makeHudState({ openStation: null }));
    expect(byStation.isVisible()).toBe(false);

    const byPause = createHints();
    byPause.update(makeHudState());
    byPause.update(makeHudState({ flow: 'paused' }));
    expect(byPause.isVisible()).toBe(false);

    const byConversation = createHints();
    byConversation.update(makeHudState());
    byConversation.update(
      makeHudState({ conversation: { lines: [{ speaker: 'NPC', line: 'Hi' }], choices: [] } }),
    );
    expect(byConversation.isVisible()).toBe(false);

    const byDomOverlay = createHints();
    const hudRoot = new StubElement('div');
    hudRoot.className = 'hud';
    hudRoot.setAttribute('data-overlay', 'none');
    hudRoot.append(byDomOverlay.el as unknown as StubElement);

    byDomOverlay.update(makeHudState());
    expect(byDomOverlay.isVisible()).toBe(true);
    hudRoot.setAttribute('data-overlay', 'inventory');
    byDomOverlay.update(makeHudState());
    expect(byDomOverlay.isVisible()).toBe(false);
  });

  test('uses the live overlay state without searching HUD descendants', () => {
    installStubDom();
    let open = false;
    const hints = createHints(() => open);
    const closest = vi.spyOn(hints.el, 'closest');
    const state = makeHudState();
    for (let frame = 0; frame < 60; frame++) hints.update(state);
    expect(hints.isVisible()).toBe(true);
    open = true;
    hints.update(state);
    expect(hints.isDismissed()).toBe(true);
    hints.show();
    open = false;
    hints.update(state);
    expect(hints.isVisible()).toBe(true);
    expect(closest).not.toHaveBeenCalled();
  });

  test('allows explicit show() re-display and hide() after dismissal', () => {
    installStubDom();
    const hints = createHints();

    hints.update(makeHudState({ me: { x: 0, z: 0, angle: 0 } }));
    hints.update(makeHudState({ me: { x: 3, z: 0, angle: 0 } }));
    expect(hints.isVisible()).toBe(false);

    // Explicit re-show re-anchors current position so idle updates remain visible.
    hints.show();
    expect(hints.isVisible()).toBe(true);
    expect(hints.isDismissed()).toBe(false);
    hints.update(makeHudState({ me: { x: 3, z: 0, angle: 0 } }));
    expect(hints.isVisible()).toBe(true);

    // Further movement hides again.
    hints.update(makeHudState({ me: { x: 4, z: 0, angle: 0 } }));
    expect(hints.isVisible()).toBe(false);

    // Explicit show() while an overlay is open stays visible across that overlay closing.
    hints.update(makeHudState({ openStation: 'gaffer' }));
    hints.show();
    hints.update(makeHudState({ openStation: null }));
    expect(hints.isVisible()).toBe(true);

    // Opening a subsequent overlay dismisses again.
    hints.update(makeHudState({ openStation: 'supervisor' }));
    expect(hints.isVisible()).toBe(false);

    hints.show();
    expect(hints.isVisible()).toBe(true);
    hints.hide();
    expect(hints.isVisible()).toBe(false);
  });
});

describe('createBarks bounded stack', () => {
  test('shows at most two, and the rest of a burst waits its turn', () => {
    vi.useFakeTimers();
    installStubDom();
    const barks = createBarks();
    const el = barks.el as unknown as StubElement;

    try {
      const burst = Array.from({ length: 6 }, (_, i) => ({
        id: i + 1,
        speaker: `UNIT-${i + 1}`,
        line: `Message ${i + 1}`,
      }));

      barks.update(makeHudState({ barks: burst }));
      expect(barks.visibleCount()).toBe(2);
      expect(el.children).toHaveLength(2);
      const shown = () => el.children.map((row) => row.children[1]?.textContent);
      expect(shown()).toEqual(['Message 1', 'Message 2']);

      // Re-rendering the same store snapshot does not duplicate already-seen barks.
      barks.update(makeHudState({ barks: burst }));
      expect(el.children).toHaveLength(2);

      vi.advanceTimersByTime(3500);
      expect(shown()).toEqual(['Message 3', 'Message 4']);
    } finally {
      barks.dispose();
    }
  });

  test('bounds mixed bark + loot/combat push notifications to two at once, in order', () => {
    vi.useFakeTimers();
    installStubDom();
    const barks = createBarks();
    const el = barks.el as unknown as StubElement;

    try {
      barks.update(makeHudState({ barks: [{ id: 1, speaker: 'OVERSEER', line: 'Keep moving' }] }));
      barks.push('LOOT', '+12 Scrip', 'pickup');
      barks.push('LOOT', '+1 Alloy Bolt', 'pickup');
      barks.push('LEVEL', 'Level 2 Reached', 'levelup');
      barks.push('ALERT', 'Reinforcements inbound', 'warn');
      expect(el.getAttribute('role')).toBe('log');
      expect(el.getAttribute('aria-live')).toBe('polite');

      expect(barks.visibleCount()).toBe(2);
      vi.advanceTimersByTime(3500);
      expect(el.children.map((row) => row.children[1]?.textContent)).toEqual([
        '+1 Alloy Bolt',
        'Level 2 Reached',
      ]);
      expect(el.children[0]?.getAttribute('data-toast-kind')).toBe('pickup');
      expect(el.children[1]?.getAttribute('data-toast-kind')).toBe('levelup');
      vi.advanceTimersByTime(3500);
      expect(el.children[1]?.getAttribute('data-toast-kind')).toBe('warn');
    } finally {
      barks.dispose();
    }
  });

  test('expires staggered toasts independently via fake timers and step()', () => {
    vi.useFakeTimers();
    installStubDom();
    const barks = createBarks();
    const el = barks.el as unknown as StubElement;

    try {
      barks.push('A', 'First', 'bark');
      vi.advanceTimersByTime(2000);
      barks.push('B', 'Second', 'pickup');
      expect(el.children).toHaveLength(2);

      // At t = 6000ms, First expires while Second still has 2000ms left.
      vi.advanceTimersByTime(4000);
      expect(el.children).toHaveLength(1);
      expect(el.children[0]?.children[1]?.textContent).toBe('Second');

      // Stepping manually removes Second.
      barks.step(2000);
      expect(el.children).toHaveLength(0);
      expect(barks.visibleCount()).toBe(0);
    } finally {
      barks.dispose();
    }
  });

  test('hides when subtitles are disabled and cleans up on clear()/dispose()', () => {
    vi.useFakeTimers();
    installStubDom();
    const barks = createBarks();
    const el = barks.el as unknown as StubElement;

    barks.update(
      makeHudState({
        settings: { ...DEFAULT_SETTINGS, subtitles: false },
        barks: [{ id: 1, speaker: 'NPC', line: 'Hidden line' }],
      }),
    );
    expect(el.hidden).toBe(true);
    expect(el.children).toHaveLength(0);

    barks.update(
      makeHudState({
        settings: { ...DEFAULT_SETTINGS, subtitles: true },
        barks: [{ id: 2, speaker: 'NPC', line: 'Visible line' }],
      }),
    );
    expect(el.hidden).toBe(false);
    expect(el.children).toHaveLength(1);

    barks.clear();
    expect(el.children).toHaveLength(0);

    barks.push('LOOT', 'Test', 'pickup');
    expect(el.children).toHaveLength(1);
    barks.dispose();
    expect(el.children).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
